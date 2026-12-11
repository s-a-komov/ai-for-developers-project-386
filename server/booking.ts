import { randomUUID } from 'node:crypto'

import type { components } from '../src/shared/api.types.ts'
import {
  BOOKING_WINDOW_DAYS,
  SLOT_STEP_MINUTES,
  TIME_ZONE,
  WORKDAY_END,
  WORKDAY_START,
} from './domain.ts'
import type { MeetingType, Store } from './store.ts'

type Booking = components['schemas']['Booking']

export interface ValidBookingInput {
  meetingTypeId: string
  start: Temporal.Instant
  guestName: string
  phone: string
}

export type BookingValidation =
  | { ok: true; input: ValidBookingInput }
  | { ok: false; fields: Record<string, string> }

const PHONE_PATTERN = /^\+\d[\d\s()-]*$/

function textField(
  body: Record<string, unknown>,
  key: string,
): string | undefined {
  const value = body[key]
  return typeof value === 'string' ? value : undefined
}

/**
 * Проверяет тело POST /api/bookings и приводит имя и телефон к каноническому виду.
 * Невалидный ISO-старт — ошибка поля (`400`), а не конфликт слота.
 */
export function validateBookingRequest(body: unknown): BookingValidation {
  const fields: Record<string, string> = {}
  const source =
    typeof body === 'object' && body !== null && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : {}

  const meetingTypeId = textField(source, 'meetingTypeId')?.trim()
  if (!meetingTypeId) {
    fields.meetingTypeId = 'Укажите тип встречи'
  }

  const rawStart = textField(source, 'start')?.trim()
  let start: Temporal.Instant | undefined
  if (!rawStart) {
    fields.start = 'Укажите время'
  } else {
    try {
      start = Temporal.Instant.from(rawStart)
    } catch {
      fields.start = 'Некорректная дата и время'
    }
  }

  const guestName = textField(source, 'guestName')?.trim()
  if (!guestName) {
    fields.guestName = 'Укажите имя'
  } else if (guestName.length > 80) {
    fields.guestName = 'Имя не длиннее 80 символов'
  }

  const rawPhone = textField(source, 'phone')?.trim()
  let phone: string | undefined
  if (!rawPhone) {
    fields.phone = 'Укажите телефон'
  } else {
    const digits = rawPhone.replace(/\D/g, '')
    if (
      !PHONE_PATTERN.test(rawPhone) ||
      digits.length < 10 ||
      digits.length > 15
    ) {
      fields.phone = 'Телефон в формате +7 900 123-45-67'
    } else {
      phone = `+${digits}`
    }
  }

  if (
    Object.keys(fields).length > 0 ||
    !meetingTypeId ||
    !start ||
    !guestName ||
    !phone
  ) {
    return { ok: false, fields }
  }

  return {
    ok: true,
    input: { meetingTypeId, start, guestName, phone },
  }
}

function isOffGrid(start: Temporal.ZonedDateTime): boolean {
  return (
    start.minute % SLOT_STEP_MINUTES !== 0 ||
    start.second !== 0 ||
    start.millisecond !== 0 ||
    start.microsecond !== 0 ||
    start.nanosecond !== 0
  )
}

/**
 * Проверяет пересечения и вставляет запись одной синхронной секцией.
 *
 * Между проверкой занятости и `store.bookings.push` нет `await` и I/O, поэтому
 * два одновременных запроса в одном процессе не займут один слот.
 * Возвращает `null`, если старт недопустим или уже занят.
 */
export function attemptBooking(
  store: Store,
  meetingType: MeetingType,
  input: ValidBookingInput,
  now: Temporal.Instant,
): Booking | null {
  const start = input.start.toZonedDateTimeISO(TIME_ZONE)
  const end = start.add({ minutes: meetingType.durationMinutes })
  const date = start.toPlainDate()
  const today = now.toZonedDateTimeISO(TIME_ZONE).toPlainDate()
  const windowEnd = today.add({ days: BOOKING_WINDOW_DAYS - 1 })

  if (
    isOffGrid(start) ||
    Temporal.PlainDate.compare(date, today) < 0 ||
    Temporal.PlainDate.compare(date, windowEnd) > 0 ||
    Temporal.Instant.compare(input.start, now) <= 0
  ) {
    return null
  }

  const dayStart = date.toZonedDateTime({
    timeZone: TIME_ZONE,
    plainTime: Temporal.PlainTime.from(WORKDAY_START),
  })
  const dayEnd = date.toZonedDateTime({
    timeZone: TIME_ZONE,
    plainTime: Temporal.PlainTime.from(WORKDAY_END),
  })

  if (
    Temporal.ZonedDateTime.compare(start, dayStart) < 0 ||
    Temporal.ZonedDateTime.compare(end, dayEnd) > 0
  ) {
    return null
  }

  const startInstant = start.toInstant()
  const endInstant = end.toInstant()
  const overlaps = store.bookings.some(
    (booking) =>
      Temporal.Instant.compare(
        startInstant,
        Temporal.Instant.from(booking.end),
      ) < 0 &&
      Temporal.Instant.compare(
        Temporal.Instant.from(booking.start),
        endInstant,
      ) < 0,
  )

  if (overlaps) {
    return null
  }

  const booking = {
    id: randomUUID(),
    meetingTypeId: meetingType.id,
    meetingTypeName: meetingType.name,
    start: startInstant.toString(),
    end: endInstant.toString(),
    guestName: input.guestName,
    phone: input.phone,
    createdAt: now.toString(),
  } satisfies Booking

  store.bookings.push({
    id: booking.id,
    meetingTypeId: booking.meetingTypeId,
    start: booking.start,
    end: booking.end,
    guestName: booking.guestName,
    phone: booking.phone,
    createdAt: booking.createdAt,
  })

  return booking
}
