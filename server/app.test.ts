// @vitest-environment node
import type { FastifyInstance } from 'fastify'
import { afterEach, describe, expect, it } from 'vitest'

import { createApp } from './app.ts'
import { attemptBooking } from './booking.ts'
import { createDemoBookings, SEED_MEETING_TYPES } from './seed.ts'
import {
  createStore,
  type BookingRecord,
  type MeetingType,
} from './store.ts'

const FIXED_NOW = () => Temporal.Instant.from('2026-12-11T09:00:00Z')

const VALID_MEETING_TYPE = {
  id: 'quick-call',
  name: 'Быстрая встреча',
  description: 'Пятнадцатиминутная встреча по любому вопросу.',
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

function storedBooking(
  meetingTypeId: string,
  start: string,
  end: string,
): BookingRecord {
  return {
    id: `seed-${start}`,
    meetingTypeId,
    start,
    end,
    guestName: 'Тестовый Гость',
    phone: '+79000000000',
    createdAt: '2026-12-11T05:00:00Z',
  }
}

function startAt(instant: string, bookings: BookingRecord[] = []) {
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
    const bookings = [
      storedBooking(
        'consultation',
        '2026-12-11T08:00:00Z',
        '2026-12-11T08:30:00Z',
      ),
    ]
    const app = startAt('2026-12-11T05:00:00Z', bookings)

    const { days } = await getAvailability(app)
    const starts = (days[0]?.slots ?? []).map((slot) => slot.start)

    expect(starts).not.toContain('2026-12-11T08:00:00Z')
    expect(starts).toContain('2026-12-11T08:30:00Z')
  })

  it('блокирует частичные наложения для другого типа из общей занятости', async () => {
    const bookings = [
      storedBooking(
        'intro',
        '2026-12-11T08:15:00Z',
        '2026-12-11T08:45:00Z',
      ),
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

const BOOKING_NOW = '2026-12-11T05:00:00Z'

type BookingBody = {
  id: string
  meetingTypeId: string
  meetingTypeName: string
  start: string
  end: string
  guestName: string
  phone: string
  createdAt: string
}

function bookingApp(bookings: BookingRecord[] = []) {
  return startApp({
    now: () => Temporal.Instant.from(BOOKING_NOW),
    store: createStore(SEED_MEETING_TYPES, bookings),
  })
}

function postBooking(app: FastifyInstance, payload: unknown) {
  return app.inject({
    method: 'POST',
    url: '/api/bookings',
    payload: payload as Record<string, unknown>,
  })
}

function validBooking(overrides: Record<string, unknown> = {}) {
  return {
    meetingTypeId: 'intro',
    start: '2026-12-11T06:00:00Z',
    guestName: 'Анна Петрова',
    phone: '+7 900 123-45-67',
    ...overrides,
  }
}

describe('POST /api/bookings', () => {
  it('создаёт запись и возвращает 201 с вычисленными end, createdAt и названием типа', async () => {
    const app = bookingApp()

    const response = await postBooking(
      app,
      validBooking({ guestName: '  Анна Петрова  ' }),
    )

    expect(response.statusCode).toBe(201)

    const body = response.json() as BookingBody
    expect(body).toMatchObject({
      meetingTypeId: 'intro',
      meetingTypeName: 'Знакомство',
      start: '2026-12-11T06:00:00Z',
      end: '2026-12-11T06:30:00Z',
      guestName: 'Анна Петрова',
      phone: '+79001234567',
      createdAt: BOOKING_NOW,
    })
    expect(body.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    )
  })

  it('отклоняет пустые поля с 400 VALIDATION_ERROR и ошибками по полям', async () => {
    const app = bookingApp()

    const response = await postBooking(app, {})

    expect(response.statusCode).toBe(400)
    expect(response.json()).toMatchObject({
      error: {
        code: 'VALIDATION_ERROR',
        fields: {
          meetingTypeId: expect.any(String),
          start: expect.any(String),
          guestName: expect.any(String),
          phone: expect.any(String),
        },
      },
    })
  })

  it('валидирует длину имени и формат телефона', async () => {
    const app = bookingApp()

    const longName = await postBooking(
      app,
      validBooking({ guestName: 'а'.repeat(81) }),
    )
    expect(longName.statusCode).toBe(400)
    expect(longName.json()).toMatchObject({
      error: { code: 'VALIDATION_ERROR', fields: { guestName: expect.any(String) } },
    })

    const badPhone = await postBooking(
      app,
      validBooking({ phone: '12-34' }),
    )
    expect(badPhone.statusCode).toBe(400)
    expect(badPhone.json()).toMatchObject({
      error: { code: 'VALIDATION_ERROR', fields: { phone: expect.any(String) } },
    })
  })

  it('отклоняет невалидный ISO-старт как 400', async () => {
    const app = bookingApp()

    const response = await postBooking(
      app,
      validBooking({ start: 'not-an-instant' }),
    )

    expect(response.statusCode).toBe(400)
    expect(response.json()).toMatchObject({
      error: { code: 'VALIDATION_ERROR', fields: { start: expect.any(String) } },
    })
  })

  it('приводит телефон к виду «+» и цифры', async () => {
    const app = bookingApp()

    const response = await postBooking(
      app,
      validBooking({ phone: '+7 (900) 123-45-67' }),
    )

    expect(response.statusCode).toBe(201)
    expect((response.json() as BookingBody).phone).toBe('+79001234567')
  })

  it('возвращает 404 MEETING_TYPE_NOT_FOUND для неизвестного типа', async () => {
    const app = bookingApp()

    const response = await postBooking(
      app,
      validBooking({ meetingTypeId: 'unknown' }),
    )

    expect(response.statusCode).toBe(404)
    expect(response.json()).toMatchObject({
      error: { code: 'MEETING_TYPE_NOT_FOUND' },
    })
  })

  it.each([
    ['не по 30-минутной сетке', { start: '2026-12-11T06:15:00Z' }],
    ['вне 14-дневного окна', { start: '2026-12-25T06:00:00Z' }],
    ['в прошлом', { start: '2026-12-10T06:00:00Z' }],
    ['ровно сейчас', { start: BOOKING_NOW }],
    [
      'не влезает до 18:00',
      { meetingTypeId: 'consultation', start: '2026-12-11T14:30:00Z' },
    ],
  ])('возвращает 409 SLOT_UNAVAILABLE: %s', async (_name, overrides) => {
    const app = bookingApp()

    const response = await postBooking(app, validBooking(overrides))

    expect(response.statusCode).toBe(409)
    expect(response.json()).toMatchObject({
      error: { code: 'SLOT_UNAVAILABLE' },
    })
  })

  it('возвращает 409, когда слот уже занят записью другого типа', async () => {
    const app = bookingApp([
      storedBooking(
        'consultation',
        '2026-12-11T06:00:00Z',
        '2026-12-11T07:00:00Z',
      ),
    ])

    const response = await postBooking(app, validBooking())

    expect(response.statusCode).toBe(409)
    expect(response.json()).toMatchObject({
      error: { code: 'SLOT_UNAVAILABLE' },
    })
  })

  it('блокирует 30-минутный слот в 10:30 при 60-минутной встрече в 10:00', async () => {
    const app = bookingApp([
      storedBooking(
        'consultation',
        '2026-12-11T07:00:00Z',
        '2026-12-11T08:00:00Z',
      ),
    ])

    const response = await postBooking(
      app,
      validBooking({ start: '2026-12-11T07:30:00Z' }),
    )

    expect(response.statusCode).toBe(409)
    expect(response.json()).toMatchObject({
      error: { code: 'SLOT_UNAVAILABLE' },
    })

    const { days } = await getAvailability(app, 'intro')
    const starts = (days[0]?.slots ?? []).map((slot) => slot.start)

    expect(starts).not.toContain('2026-12-11T07:30:00Z')
    expect(starts).toContain('2026-12-11T08:00:00Z')
  })

  it('разрешает смежные слоты: следующая встреча начинается в момент окончания', async () => {
    const app = bookingApp()

    const first = await postBooking(app, validBooking())
    const second = await postBooking(
      app,
      validBooking({ start: '2026-12-11T06:30:00Z' }),
    )

    expect(first.statusCode).toBe(201)
    expect(second.statusCode).toBe(201)
  })

  it('вычитает созданную запись из доступности', async () => {
    const app = bookingApp()

    const created = await postBooking(app, validBooking())
    expect(created.statusCode).toBe(201)

    const { days } = await getAvailability(app, 'intro')
    const starts = (days[0]?.slots ?? []).map((slot) => slot.start)

    expect(starts).not.toContain('2026-12-11T06:00:00Z')
    expect(starts).toContain('2026-12-11T06:30:00Z')
  })

  it('блокирует частичное наложение другого типа в доступности', async () => {
    const app = bookingApp()

    const created = await postBooking(
      app,
      validBooking({
        meetingTypeId: 'consultation',
        start: '2026-12-11T06:00:00Z',
      }),
    )
    expect(created.statusCode).toBe(201)

    const { days } = await getAvailability(app, 'intro')
    const starts = (days[0]?.slots ?? []).map((slot) => slot.start)

    expect(starts).not.toContain('2026-12-11T06:00:00Z')
    expect(starts).not.toContain('2026-12-11T06:30:00Z')
    expect(starts).toContain('2026-12-11T07:00:00Z')
  })

  it('при двух одновременных одинаковых POST отдаёт один 201 и один 409', async () => {
    const app = bookingApp()

    const responses = await Promise.all([
      postBooking(app, validBooking()),
      postBooking(app, validBooking()),
    ])

    expect(
      responses.map((response) => response.statusCode).sort(),
    ).toEqual([201, 409])
  })

  it('при десяти одновременных одинаковых POST отдаёт ровно один 201', async () => {
    const app = bookingApp()

    const responses = await Promise.all(
      Array.from({ length: 10 }, () => postBooking(app, validBooking())),
    )
    const statuses = responses.map((response) => response.statusCode)

    expect(statuses.filter((status) => status === 201)).toHaveLength(1)
    expect(statuses.filter((status) => status === 409)).toHaveLength(9)
  })

  it('разрешает занять смежные слоты одновременно', async () => {
    const app = bookingApp()

    const responses = await Promise.all([
      postBooking(app, validBooking()),
      postBooking(app, validBooking({ start: '2026-12-11T06:30:00Z' })),
    ])

    expect(responses.map((response) => response.statusCode).sort()).toEqual([
      201,
      201,
    ])
  })

  it('при одновременном частичном наложении отдаёт один 201 и один 409', async () => {
    const app = bookingApp()

    const responses = await Promise.all([
      postBooking(
        app,
        validBooking({
          meetingTypeId: 'consultation',
          start: '2026-12-11T06:00:00Z',
        }),
      ),
      postBooking(
        app,
        validBooking({
          meetingTypeId: 'deep-dive',
          start: '2026-12-11T06:30:00Z',
        }),
      ),
    ])

    expect(
      responses.map((response) => response.statusCode).sort(),
    ).toEqual([201, 409])
  })

  it('отклоняет некорректный JSON как 400 VALIDATION_ERROR', async () => {
    const app = bookingApp()

    const response = await app.inject({
      method: 'POST',
      url: '/api/bookings',
      headers: { 'content-type': 'application/json' },
      payload: '{"meetingTypeId":',
    })

    expect(response.statusCode).toBe(400)
    expect(response.json()).toMatchObject({
      error: { code: 'VALIDATION_ERROR' },
    })
  })
})

describe('GET /api/owner/meetings', () => {
  const OWNER_NOW = '2026-12-11T09:00:00Z'

  function ownerMeetingsApp(bookings: BookingRecord[] = []) {
    return startApp({
      now: () => Temporal.Instant.from(OWNER_NOW),
      store: createStore(SEED_MEETING_TYPES, bookings),
    })
  }

  function getOwnerMeetings(app: FastifyInstance) {
    return app.inject({ method: 'GET', url: '/api/owner/meetings' })
  }

  it('отдаёт только встречи с end > now, включая идущую', async () => {
    const app = ownerMeetingsApp([
      storedBooking('intro', '2026-12-11T06:00:00Z', '2026-12-11T06:30:00Z'),
      storedBooking(
        'consultation',
        '2026-12-11T08:00:00Z',
        '2026-12-11T09:00:00Z',
      ),
      storedBooking('deep-dive', '2026-12-11T08:30:00Z', '2026-12-11T10:00:00Z'),
    ])

    const response = await getOwnerMeetings(app)

    expect(response.statusCode).toBe(200)
    expect(
      (response.json() as { meetings: BookingBody[] }).meetings.map(
        (meeting) => meeting.id,
      ),
    ).toEqual(['seed-2026-12-11T08:30:00Z'])
  })

  it('сортирует по возрастанию start и подставляет название типа', async () => {
    const app = ownerMeetingsApp([
      storedBooking('intro', '2026-12-13T06:00:00Z', '2026-12-13T06:30:00Z'),
      storedBooking('deep-dive', '2026-12-11T08:30:00Z', '2026-12-11T10:00:00Z'),
      storedBooking(
        'consultation',
        '2026-12-12T07:00:00Z',
        '2026-12-12T08:00:00Z',
      ),
    ])

    const response = await getOwnerMeetings(app)
    const meetings = (response.json() as { meetings: BookingBody[] }).meetings

    expect(meetings.map((meeting) => meeting.start)).toEqual([
      '2026-12-11T08:30:00Z',
      '2026-12-12T07:00:00Z',
      '2026-12-13T06:00:00Z',
    ])
    expect(meetings.map((meeting) => meeting.meetingTypeName)).toEqual([
      'Разбор задачи',
      'Консультация',
      'Знакомство',
    ])
    expect(meetings[0]).toEqual({
      id: 'seed-2026-12-11T08:30:00Z',
      meetingTypeId: 'deep-dive',
      meetingTypeName: 'Разбор задачи',
      start: '2026-12-11T08:30:00Z',
      end: '2026-12-11T10:00:00Z',
      guestName: 'Тестовый Гость',
      phone: '+79000000000',
    })
  })

  it('отдаёт пустой список, когда встреч нет', async () => {
    const app = ownerMeetingsApp()

    const response = await getOwnerMeetings(app)

    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual({ meetings: [] })
  })

  it('показывает запись, созданную гостем через POST /api/bookings', async () => {
    const app = startAt('2026-12-11T05:00:00Z')

    const created = await postBooking(app, validBooking())
    expect(created.statusCode).toBe(201)

    const response = await getOwnerMeetings(app)

    expect(response.json()).toEqual({
      meetings: [
        {
          id: (created.json() as BookingBody).id,
          meetingTypeId: 'intro',
          meetingTypeName: 'Знакомство',
          start: '2026-12-11T06:00:00Z',
          end: '2026-12-11T06:30:00Z',
          guestName: 'Анна Петрова',
          phone: '+79001234567',
        },
      ],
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
        name: '  Быстрая встреча  ',
        description: '  Пятнадцатиминутная встреча по любому вопросу.  ',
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
    ['id с кириллицей', { id: 'быстрый-слот' }, 'id'],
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

describe('демо-записи на старте', () => {
  const demoApp = (options: Parameters<typeof createApp>[0] = {}) =>
    startApp({ seedDemoBookings: true, ...options })

  function getMeetings(app: FastifyInstance) {
    return app.inject({ method: 'GET', url: '/api/owner/meetings' })
  }

  it('блокирует слоты всех типов, включая частичные наложения', async () => {
    const app = demoApp()

    const intro = await getAvailability(app, 'intro')
    const introTomorrow =
      intro.days.find((day) => day.date === '2026-12-12')?.slots ?? []
    const introDayAfter =
      intro.days.find((day) => day.date === '2026-12-13')?.slots ?? []
    const introStarts = introTomorrow.map((slot) => slot.start)
    const introDayAfterStarts = introDayAfter.map((slot) => slot.start)

    expect(introStarts).not.toContain('2026-12-12T07:00:00Z')
    expect(introStarts).toContain('2026-12-12T07:30:00Z')
    expect(introStarts).not.toContain('2026-12-12T11:00:00Z')
    expect(introStarts).not.toContain('2026-12-12T11:30:00Z')
    expect(introStarts).toContain('2026-12-12T12:00:00Z')
    expect(introDayAfterStarts).not.toContain('2026-12-13T13:00:00Z')
    expect(introDayAfterStarts).toContain('2026-12-13T14:30:00Z')

    const consultation = await getAvailability(app, 'consultation')
    const consultationTomorrow =
      consultation.days.find((day) => day.date === '2026-12-12')?.slots ?? []
    const consultationStarts = consultationTomorrow.map((slot) => slot.start)

    expect(consultationStarts).not.toContain('2026-12-12T06:30:00Z')
    expect(consultationStarts).toContain('2026-12-12T07:30:00Z')
    expect(consultationStarts).not.toContain('2026-12-12T11:00:00Z')
    expect(consultationStarts).toContain('2026-12-12T12:00:00Z')

    const deepDive = await getAvailability(app, 'deep-dive')
    const deepDiveTomorrow =
      deepDive.days.find((day) => day.date === '2026-12-12')?.slots ?? []
    const deepDiveDayAfter =
      deepDive.days.find((day) => day.date === '2026-12-13')?.slots ?? []
    const deepDiveStarts = deepDiveTomorrow.map((slot) => slot.start)
    const deepDiveDayAfterStarts = deepDiveDayAfter.map((slot) => slot.start)

    expect(deepDiveStarts).not.toContain('2026-12-12T06:30:00Z')
    expect(deepDiveStarts).toContain('2026-12-12T07:30:00Z')
    expect(deepDiveStarts).not.toContain('2026-12-12T11:00:00Z')
    expect(deepDiveStarts).toContain('2026-12-12T12:00:00Z')
    expect(deepDiveDayAfterStarts).not.toContain('2026-12-13T12:00:00Z')
    expect(deepDiveDayAfterStarts).not.toContain('2026-12-13T13:00:00Z')
    expect(deepDiveDayAfterStarts).toContain('2026-12-13T11:30:00Z')
  })

  it('чистый старт отдаёт три демо-записи в порядке начала', async () => {
    const app = demoApp()

    const response = await getMeetings(app)

    expect(response.statusCode).toBe(200)
    expect(
      (response.json() as { meetings: BookingBody[] }).meetings,
    ).toEqual([
      {
        id: expect.any(String),
        meetingTypeId: 'intro',
        meetingTypeName: 'Знакомство',
        start: '2026-12-12T07:00:00Z',
        end: '2026-12-12T07:30:00Z',
        guestName: 'Анна Петрова',
        phone: '+79001234567',
      },
      {
        id: expect.any(String),
        meetingTypeId: 'consultation',
        meetingTypeName: 'Консультация',
        start: '2026-12-12T11:00:00Z',
        end: '2026-12-12T12:00:00Z',
        guestName: 'Илья Соколов',
        phone: '+79002345678',
      },
      {
        id: expect.any(String),
        meetingTypeId: 'deep-dive',
        meetingTypeName: 'Разбор задачи',
        start: '2026-12-13T13:00:00Z',
        end: '2026-12-13T14:30:00Z',
        guestName: 'Мария Волкова',
        phone: '+79003456789',
      },
    ])
  })

  it('демо-записи проходят доменные правила бронирования', async () => {
    const now = FIXED_NOW()
    const store = createStore(SEED_MEETING_TYPES)
    const demoBookings = createDemoBookings(now)

    expect(demoBookings).toHaveLength(3)

    for (const demo of demoBookings) {
      const meetingType = SEED_MEETING_TYPES.find(
        (candidate) => candidate.id === demo.meetingTypeId,
      )
      expect(meetingType).toBeDefined()

      const booked = attemptBooking(
        store,
        meetingType as MeetingType,
        {
          meetingTypeId: demo.meetingTypeId,
          start: Temporal.Instant.from(demo.start),
          guestName: demo.guestName,
          phone: demo.phone,
        },
        now,
      )

      expect(booked).not.toBeNull()
      expect(booked?.end).toBe(demo.end)
    }

    expect(store.bookings).toHaveLength(3)
  })

  it('повторный запуск на том же хранилище не дублирует демо-записи', async () => {
    const store = createStore(SEED_MEETING_TYPES)

    demoApp({ store })
    const second = demoApp({ store })
    const response = await getMeetings(second)

    expect(
      (response.json() as { meetings: BookingBody[] }).meetings,
    ).toHaveLength(3)
  })

  it('не сеет демо-записи поверх непустого хранилища', async () => {
    const existing = storedBooking(
      'intro',
      '2026-12-12T06:00:00Z',
      '2026-12-12T06:30:00Z',
    )
    const app = demoApp({
      store: createStore(SEED_MEETING_TYPES, [existing]),
    })

    const response = await getMeetings(app)

    expect(
      (response.json() as { meetings: BookingBody[] }).meetings.map(
        (meeting) => meeting.id,
      ),
    ).toEqual([existing.id])
  })
})
