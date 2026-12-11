import { randomUUID } from 'node:crypto'

import type { components } from '../src/shared/api.types.ts'
import {
  validateGuestDetails,
  type GuestDetails,
} from '../src/shared/booking.ts'
import { TIME_ZONE } from './domain.ts'
import {
  bookingIntervals,
  isSlotStartAllowed,
  overlaps,
  slotInterval,
} from './schedule.ts'
import type { MeetingType, Store } from './store.ts'

type Booking = components['schemas']['Booking']

export interface ValidBookingInput extends GuestDetails {
  meetingTypeId: string
  start: Temporal.Instant
}

export type BookingValidation =
  | { ok: true; input: ValidBookingInput }
  | { ok: false; fields: Record<string, string> }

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

  const guest = validateGuestDetails({
    guestName: source.guestName,
    phone: source.phone,
  })

  if (!guest.ok) {
    Object.assign(fields, guest.fields)
  }

  if (
    Object.keys(fields).length > 0 ||
    !meetingTypeId ||
    !start ||
    !guest.ok
  ) {
    return { ok: false, fields }
  }

  return {
    ok: true,
    input: { meetingTypeId, start, ...guest.guest },
  }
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

  if (!isSlotStartAllowed(start, meetingType.durationMinutes, now)) {
    return null
  }

  const slot = slotInterval(start, meetingType.durationMinutes)
  const isTaken = bookingIntervals(store.bookings).some((booking) =>
    overlaps(slot, booking),
  )

  if (isTaken) {
    return null
  }

  const booking = {
    id: randomUUID(),
    meetingTypeId: meetingType.id,
    meetingTypeName: meetingType.name,
    start: slot.start.toString(),
    end: slot.end.toString(),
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
