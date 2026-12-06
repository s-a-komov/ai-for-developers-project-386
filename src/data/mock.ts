import type { MeetingType } from '@/types/booking'

export const OWNER = {
  name: 'Алексей Смирнов',
  timezone: 'Europe/Moscow',
  workingHours: '10:00–19:00',
}

export const MEETING_TYPES: MeetingType[] = [
  {
    id: 'intro',
    title: 'Знакомство',
    description: 'Короткий разговор, чтобы обсудить задачу и понять, чем я могу помочь.',
    durationMinutes: 30,
  },
  {
    id: 'consultation',
    title: 'Консультация',
    description: 'Разбор архитектуры, кода или процесса разработки с рекомендациями.',
    durationMinutes: 60,
  },
  {
    id: 'pair-review',
    title: 'Парное ревью',
    description: 'Совместная работа над пул-реквестом: читаем код и обсуждаем правки.',
    durationMinutes: 90,
  },
]
