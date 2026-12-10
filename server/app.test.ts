// @vitest-environment node
import type { FastifyInstance } from 'fastify'
import { afterEach, describe, expect, it } from 'vitest'

import { createApp } from './app.ts'
import { SEED_MEETING_TYPES } from './seed.ts'
import {
  createStore,
  type BookingInterval,
  type MeetingType,
} from './store.ts'

const FIXED_NOW = () => Temporal.Instant.from('2026-12-11T09:00:00Z')

const VALID_MEETING_TYPE = {
  id: 'quick-call',
  name: 'Быстрый созвон',
  description: 'Пятнадцатиминутный созвон по любому вопросу.',
  durationMinutes: 15,
}

function createMeetingTypePayload(overrides: Record<string, unknown> = {}) {
  return { ...VALID_MEETING_TYPE, ...overrides }
}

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

type AvailabilityBody = {
  meetingType: MeetingType
  days: Array<{ date: string; slots: Array<{ start: string; end: string }> }>
}

async function getAvailability(
  app: FastifyInstance,
  id = 'intro',
): Promise<AvailabilityBody> {
  const response = await app.inject({
    method: 'GET',
    url: `/api/meeting-types/${id}/availability`,
  })

  expect(response.statusCode).toBe(200)
  return response.json() as AvailabilityBody
}

function startAt(instant: string, bookings: BookingInterval[] = []) {
  return startApp({
    now: () => Temporal.Instant.from(instant),
    store: createStore(SEED_MEETING_TYPES, bookings),
  })
}

describe('GET /api/meeting-types/:id/availability', () => {
  it('отдаёт 14 дней от московского сегодня и включает 14-й день', async () => {
    const app = startApp({
      now: () => Temporal.Instant.from('2026-12-11T05:00:00Z'),
    })

    const body = await getAvailability(app)

    expect(body.meetingType.id).toBe('intro')
    expect(body.days).toHaveLength(14)
    expect(body.days.map((day) => day.date)).toEqual([
      '2026-12-11',
      '2026-12-12',
      '2026-12-13',
      '2026-12-14',
      '2026-12-15',
      '2026-12-16',
      '2026-12-17',
      '2026-12-18',
      '2026-12-19',
      '2026-12-20',
      '2026-12-21',
      '2026-12-22',
      '2026-12-23',
      '2026-12-24',
    ])
  })

  it('берёт сегодняшнюю дату по Москве, а не по UTC', async () => {
    const app = startApp({
      now: () => Temporal.Instant.from('2026-12-10T21:30:00Z'),
    })

    const body = await getAvailability(app)

    expect(body.days[0]?.date).toBe('2026-12-11')
    expect(body.days.at(-1)?.date).toBe('2026-12-24')
  })

  it('ставит старты по сетке 30 минут и не заканчивает слот позже 18:00', async () => {
    const app = startApp({
      now: () => Temporal.Instant.from('2026-12-11T05:00:00Z'),
    })

    const { days } = await getAvailability(app)
    const today = days[0]?.slots ?? []

    expect(today).toHaveLength(18)
    expect(today[0]).toEqual({
      start: '2026-12-11T06:00:00Z',
      end: '2026-12-11T06:30:00Z',
    })
    expect(today.at(-1)).toEqual({
      start: '2026-12-11T14:30:00Z',
      end: '2026-12-11T15:00:00Z',
    })
    expect(today.map((slot) => slot.start)).not.toContain(
      '2026-12-11T15:00:00Z',
    )

    for (const slot of today) {
      expect(
        Temporal.Instant.from(slot.end)
          .since(Temporal.Instant.from(slot.start))
          .total('minutes'),
      ).toBe(30)
    }
  })

  it('считает слоты по длительности выбранного типа', async () => {
    const store = createStore(
      [
        {
          id: 'long',
          name: 'Долгий',
          description: 'Длительность 90 минут.',
          durationMinutes: 90,
        },
      ],
      [],
    )
    const longApp = startApp({
      now: () => Temporal.Instant.from('2026-12-11T05:00:00Z'),
      store,
    })

    const { days } = await getAvailability(longApp, 'long')
    const today = days[0]?.slots ?? []

    expect(today).toHaveLength(16)
    expect(today.at(-1)).toEqual({
      start: '2026-12-11T13:30:00Z',
      end: '2026-12-11T15:00:00Z',
    })
  })

  it('скрывает прошедшие и уже начавшиеся старты', async () => {
    const app = startApp({
      now: () => Temporal.Instant.from('2026-12-11T06:15:00Z'),
    })

    const { days } = await getAvailability(app)

    expect(days[0]?.slots[0]?.start).toBe('2026-12-11T06:30:00Z')
  })

  it('отдаёт день без слотов пустым массивом, не убирая день из окна', async () => {
    const app = startApp({
      now: () => Temporal.Instant.from('2026-12-11T14:50:00Z'),
    })

    const body = await getAvailability(app)

    expect(body.days).toHaveLength(14)
    expect(body.days[0]).toEqual({ date: '2026-12-11', slots: [] })
  })

  it('исключает слоты, пересекающиеся с записью, но разрешает смежные', async () => {
    const bookings: BookingInterval[] = [
      {
        meetingTypeId: 'consultation',
        start: '2026-12-11T08:00:00Z',
        end: '2026-12-11T08:30:00Z',
      },
    ]
    const app = startAt('2026-12-11T05:00:00Z', bookings)

    const { days } = await getAvailability(app)
    const starts = (days[0]?.slots ?? []).map((slot) => slot.start)

    expect(starts).not.toContain('2026-12-11T08:00:00Z')
    expect(starts).toContain('2026-12-11T08:30:00Z')
  })

  it('блокирует частичные наложения для другого типа из общей занятости', async () => {
    const bookings: BookingInterval[] = [
      {
        meetingTypeId: 'intro',
        start: '2026-12-11T08:15:00Z',
        end: '2026-12-11T08:45:00Z',
      },
    ]
    const app = startAt('2026-12-11T05:00:00Z', bookings)

    const { days } = await getAvailability(app, 'consultation')
    const starts = (days[0]?.slots ?? []).map((slot) => slot.start)

    expect(starts).not.toContain('2026-12-11T08:00:00Z')
    expect(starts).not.toContain('2026-12-11T08:30:00Z')
    expect(starts).not.toContain('2026-12-11T07:30:00Z')
    expect(starts).toContain('2026-12-11T07:00:00Z')
  })

  it('возвращает 404 MEETING_TYPE_NOT_FOUND для неизвестного типа', async () => {
    const app = startApp()

    const response = await app.inject({
      method: 'GET',
      url: '/api/meeting-types/unknown/availability',
    })

    expect(response.statusCode).toBe(404)
    expect(response.json()).toMatchObject({
      error: { code: 'MEETING_TYPE_NOT_FOUND' },
    })
  })
})

describe('POST /api/meeting-types', () => {
  it('создаёт валидный тип с обрезанными пробелами и возвращает его', async () => {
    const app = startApp({ store: createStore() })

    const response = await app.inject({
      method: 'POST',
      url: '/api/meeting-types',
      payload: createMeetingTypePayload({
        id: ' quick-call ',
        name: '  Быстрый созвон  ',
        description: '  Пятнадцатиминутный созвон по любому вопросу.  ',
      }),
    })

    expect(response.statusCode).toBe(201)
    expect(response.json()).toEqual(VALID_MEETING_TYPE)

    const list = await app.inject({
      method: 'GET',
      url: '/api/meeting-types',
    })

    expect(list.json()).toEqual({ meetingTypes: [VALID_MEETING_TYPE] })
  })

  it.each([
    ['пустой id', { id: '' }, 'id'],
    ['id с заглавными буквами', { id: 'QuickCall' }, 'id'],
    ['id с кириллицей', { id: 'быстрый-созвон' }, 'id'],
    ['id с пробелом внутри', { id: 'quick call' }, 'id'],
    ['id с дефисом на конце', { id: 'quick-call-' }, 'id'],
    ['id длиннее 64 символов', { id: 'a'.repeat(65) }, 'id'],
    ['пустое название', { name: '   ' }, 'name'],
    ['название длиннее 80 символов', { name: 'а'.repeat(81) }, 'name'],
    ['пустое описание', { description: ' ' }, 'description'],
    ['описание длиннее 500 символов', { description: 'а'.repeat(501) }, 'description'],
    ['длительность меньше 15', { durationMinutes: 0 }, 'durationMinutes'],
    ['длительность не кратна 15', { durationMinutes: 20 }, 'durationMinutes'],
    ['длительность больше 180', { durationMinutes: 195 }, 'durationMinutes'],
    ['дробная длительность', { durationMinutes: 30.5 }, 'durationMinutes'],
  ])('отклоняет %s с 400 VALIDATION_ERROR', async (_case, overrides, field) => {
    const app = startApp({ store: createStore() })

    const response = await app.inject({
      method: 'POST',
      url: '/api/meeting-types',
      payload: createMeetingTypePayload(overrides),
    })

    expect(response.statusCode).toBe(400)
    expect(response.json()).toMatchObject({
      error: {
        code: 'VALIDATION_ERROR',
        fields: { [field]: expect.any(String) },
      },
    })
    expect(
      Object.keys(
        (response.json() as { error: { fields: Record<string, string> } }).error
          .fields,
      ),
    ).toEqual([field])
  })

  it('отвечает 400 VALIDATION_ERROR на некорректный JSON', async () => {
    const app = startApp()

    const response = await app.inject({
      method: 'POST',
      url: '/api/meeting-types',
      headers: { 'content-type': 'application/json' },
      payload: '{',
    })

    expect(response.statusCode).toBe(400)
    expect(response.json()).toEqual({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Некорректное тело запроса.',
        fields: {},
      },
    })
  })

  it('отклоняет дубль id с 409 MEETING_TYPE_EXISTS', async () => {    const app = startApp()

    const response = await app.inject({
      method: 'POST',
      url: '/api/meeting-types',
      payload: createMeetingTypePayload({ id: 'intro' }),
    })

    expect(response.statusCode).toBe(409)
    expect(response.json()).toEqual({
      error: {
        code: 'MEETING_TYPE_EXISTS',
        message: 'Такой идентификатор уже занят',
        fields: { id: 'Такой идентификатор уже занят' },
      },
    })
  })

  it('отклоняет дубль названия без учёта регистра и с пробелами', async () => {
    const app = startApp()

    const response = await app.inject({
      method: 'POST',
      url: '/api/meeting-types',
      payload: createMeetingTypePayload({
        id: 'another-type',
        name: '  ЗНАКОМСТВО  ',
      }),
    })

    expect(response.statusCode).toBe(409)
    expect(response.json()).toEqual({
      error: {
        code: 'MEETING_TYPE_EXISTS',
        message: 'Тип с таким названием уже есть',
        fields: { name: 'Тип с таким названием уже есть' },
      },
    })
  })

  it('включает созданный тип в список с сортировкой по длительности', async () => {
    const app = startApp({
      store: createStore([
        {
          id: 'long',
          name: 'Длинный',
          description: 'Длинный тип.',
          durationMinutes: 60,
        },
        {
          id: 'short',
          name: 'Короткий',
          description: 'Короткий тип.',
          durationMinutes: 15,
        },
      ]),
    })

    const response = await app.inject({
      method: 'POST',
      url: '/api/meeting-types',
      payload: createMeetingTypePayload({ durationMinutes: 30 }),
    })

    expect(response.statusCode).toBe(201)

    const list = await app.inject({
      method: 'GET',
      url: '/api/meeting-types',
    })

    expect(
      (list.json() as { meetingTypes: MeetingType[] }).meetingTypes.map(
        (meetingType) => meetingType.id,
      ),
    ).toEqual(['short', 'quick-call', 'long'])
  })
})
