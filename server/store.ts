import type { components } from '../src/shared/api.types.ts'

export type MeetingType = components['schemas']['MeetingType']

export interface Store {
  meetingTypes: MeetingType[]
}

/** Создаёт пустое хранилище; посев выполняется отдельно, на старте приложения. */
export function createStore(meetingTypes: MeetingType[] = []): Store {
  return { meetingTypes: [...meetingTypes] }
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
