import { randomUUID } from 'node:crypto'

import { TIME_ZONE } from './domain.ts'
import {
  createStore,
  type BookingRecord,
  type MeetingType,
  type Store,
} from './store.ts'

export const SEED_MEETING_TYPES: MeetingType[] = [
  {
    id: 'intro',
    name: 'Знакомство',
    description:
      'Короткая встреча, чтобы обсудить задачу и понять, подходим ли мы друг другу.',
    durationMinutes: 30,
  },
  {
    id: 'consultation',
    name: 'Консультация',
    description: 'Подробная консультация по вашему вопросу.',
    durationMinutes: 60,
  },
  {
    id: 'deep-dive',
    name: 'Разбор задачи',
    description: 'Глубокий разбор задачи с планом дальнейших шагов.',
    durationMinutes: 90,
  },
]

interface DemoBookingSeed {
  meetingTypeId: string
  /** Смещение в днях от московского «сегодня». */
  daysFromToday: number
  /** Московское время старта `HH:MM`. */
  time: string
  guestName: string
  phone: string
}

const DEMO_BOOKINGS: DemoBookingSeed[] = [
  {
    meetingTypeId: 'intro',
    daysFromToday: 1,
    time: '10:00',
    guestName: 'Анна Петрова',
    phone: '+79001234567',
  },
  {
    meetingTypeId: 'consultation',
    daysFromToday: 1,
    time: '14:00',
    guestName: 'Илья Соколов',
    phone: '+79002345678',
  },
  {
    meetingTypeId: 'deep-dive',
    daysFromToday: 2,
    time: '16:00',
    guestName: 'Мария Волкова',
    phone: '+79003456789',
  },
]

function seedDuration(meetingTypeId: string): number {
  const meetingType = SEED_MEETING_TYPES.find(
    (candidate) => candidate.id === meetingTypeId,
  )

  if (!meetingType) {
    throw new Error(`Неизвестный демо-тип встречи: ${meetingTypeId}`)
  }

  return meetingType.durationMinutes
}

/**
 * Три демо-записи относительно московского «сегодня».
 *
 * Даты считаются тем же путём, что и окно доступности: московская календарная
 * дата плюс дни. Время старта — московское настенное, поэтому UTC-инстанты
 * детерминированы при фиксированном `now`.
 */
export function createDemoBookings(now: Temporal.Instant): BookingRecord[] {
  const today = now.toZonedDateTimeISO(TIME_ZONE).toPlainDate()

  return DEMO_BOOKINGS.map((demo) => {
    const date = today.add({ days: demo.daysFromToday })
    const start = date.toZonedDateTime({
      timeZone: TIME_ZONE,
      plainTime: Temporal.PlainTime.from(demo.time),
    })
    const end = start.add({ minutes: seedDuration(demo.meetingTypeId) })

    return {
      id: randomUUID(),
      meetingTypeId: demo.meetingTypeId,
      start: start.toInstant().toString(),
      end: end.toInstant().toString(),
      guestName: demo.guestName,
      phone: demo.phone,
      createdAt: now.toString(),
    }
  })
}

/** Демо-хранилище: три типа встреч; записи сеются отдельно, на старте приложения. */
export function createSeededStore() {
  return createStore(SEED_MEETING_TYPES)
}

/** Добавляет демо-записи, только если хранилище пустое: повторный посев не дублирует. */
export function seedDemoBookings(store: Store, now: Temporal.Instant): Store {
  if (store.bookings.length > 0) {
    return store
  }

  store.bookings.push(...createDemoBookings(now))
  return store
}
