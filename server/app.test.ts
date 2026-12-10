// @vitest-environment node
import type { FastifyInstance } from 'fastify'
import { afterEach, describe, expect, it } from 'vitest'

import { createApp } from './app.ts'
import { createStore, type MeetingType } from './store.ts'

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
