// @vitest-environment node
import type { FastifyInstance } from 'fastify'
import { afterEach, describe, expect, it } from 'vitest'

import { createApp } from './app.ts'
import { createStore, type MeetingType } from './store.ts'

const FIXED_NOW = () => Temporal.Instant.from('2026-12-11T09:00:00Z')

const apps: FastifyInstance[] = []

afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()))
})

function startApp(options: Parameters<typeof createApp>[0] = {}) {
  const app = createApp({ now: FIXED_NOW, ...options })
  apps.push(app)
  return app
}

describe('GET /api/owner', () => {
  it('отдаёт профиль владельца и константы расписания', async () => {
    const app = startApp()

    const response = await app.inject({ method: 'GET', url: '/api/owner' })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual({
      name: 'Алексей Смирнов',
      timezone: 'Europe/Moscow',
      workdayStart: '09:00',
      workdayEnd: '18:00',
      slotStepMinutes: 30,
      bookingWindowDays: 14,
    })
  })
})

describe('GET /api/meeting-types', () => {
  it('отдаёт три демо-типа по возрастанию длительности', async () => {
    const app = startApp()

    const response = await app.inject({
      method: 'GET',
      url: '/api/meeting-types',
    })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual({
      meetingTypes: [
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
      ],
    })
  })

  it('не подсевает данные в явно пустое хранилище', async () => {
    const app = startApp({ store: createStore() })

    const response = await app.inject({
      method: 'GET',
      url: '/api/meeting-types',
    })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual({ meetingTypes: [] })
  })

  it('сортирует по длительности и сохраняет порядок создания при равенстве', async () => {
    const meetingTypes: MeetingType[] = [
      {
        id: 'early',
        name: 'Ранний',
        description: 'Создан первым.',
        durationMinutes: 45,
      },
      {
        id: 'late',
        name: 'Поздний',
        description: 'Создан вторым.',
        durationMinutes: 45,
      },
      {
        id: 'short',
        name: 'Короткий',
        description: 'Создан третьим.',
        durationMinutes: 15,
      },
    ]
    const app = startApp({ store: createStore(meetingTypes) })

    const response = await app.inject({
      method: 'GET',
      url: '/api/meeting-types',
    })

    expect(response.statusCode).toBe(200)
    expect(
      (response.json() as { meetingTypes: MeetingType[] }).meetingTypes.map(
        (meetingType) => meetingType.id,
      ),
    ).toEqual(['short', 'early', 'late'])
  })
})
