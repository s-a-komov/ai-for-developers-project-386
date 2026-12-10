import type { components } from '../src/shared/api.types.ts'

export type MeetingType = components['schemas']['MeetingType']

/** Занятый интервал `[start, end)`; записи общие для всех типов встреч. */
export interface BookingInterval {
  meetingTypeId: string
  start: string
  end: string
}

/** Сохранённая запись: интервал плюс контакты гостя. */
export interface BookingRecord extends BookingInterval {
  id: string
  guestName: string
  phone: string
  createdAt: string
}

export interface Store {
  meetingTypes: MeetingType[]
  bookings: BookingRecord[]
}

/** Создаёт пустое хранилище; посев выполняется отдельно, на старте приложения. */
export function createStore(
  meetingTypes: MeetingType[] = [],
  bookings: BookingRecord[] = [],
): Store {
  return { meetingTypes: [...meetingTypes], bookings: [...bookings] }
}

export function findMeetingType(
  store: Store,
  id: string,
): MeetingType | undefined {
  return store.meetingTypes.find((meetingType) => meetingType.id === id)
}

/**
 * Типы встреч по возрастанию длительности.
 * Array.prototype.sort стабилен, поэтому при равной длительности сохраняется порядок создания.
 */
export function listMeetingTypes(store: Store): MeetingType[] {
  return [...store.meetingTypes].sort(
    (left, right) => left.durationMinutes - right.durationMinutes,
  )
}

/** Конфликт нового типа с уже созданными: занятый id или название без учёта регистра. */
export function findMeetingTypeConflict(
  store: Store,
  meetingType: MeetingType,
): 'id' | 'name' | null {
  const name = meetingType.name.toLowerCase()

  for (const existing of store.meetingTypes) {
    if (existing.id === meetingType.id) {
      return 'id'
    }

    if (existing.name.trim().toLowerCase() === name) {
      return 'name'
    }
  }

  return null
}

/** Сохраняет тип встречи; порядок хранения — порядок создания. */
export function addMeetingType(
  store: Store,
  meetingType: MeetingType,
): MeetingType {
  store.meetingTypes.push(meetingType)
  return meetingType
}
