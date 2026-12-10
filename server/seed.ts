import { createStore, type MeetingType } from './store.ts'

export const SEED_MEETING_TYPES: MeetingType[] = [
  {
    id: 'intro',
    name: 'Знакомство',
    description:
      'Короткий созвон, чтобы обсудить задачу и понять, подходим ли мы друг другу.',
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

/** Демо-хранилище: три типа встреч, записи появятся в отдельном тикете. */
export function createSeededStore() {
  return createStore(SEED_MEETING_TYPES)
}
