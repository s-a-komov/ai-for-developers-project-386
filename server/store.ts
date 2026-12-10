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
