import { vi } from 'vitest'

import type {
  Availability,
  Booking,
  CreateBookingRequest,
  MeetingType,
  OwnerMeeting,
  OwnerProfile,
  Slot,
} from '@/lib/api'

export const OWNER_FIXTURE: OwnerProfile = {
  name: 'Алексей Смирнов',
  timezone: 'Europe/Moscow',
  workdayStart: '09:00',
  workdayEnd: '18:00',
  slotStepMinutes: 30,
  bookingWindowDays: 14,
}

export const MEETING_TYPES_FIXTURE: MeetingType[] = [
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

export const OWNER_MEETINGS_FIXTURE: OwnerMeeting[] = [
  {
    id: 'meeting-1',
    meetingTypeId: 'intro',
    meetingTypeName: 'Знакомство',
    start: '2026-12-11T09:00:00Z',
    end: '2026-12-11T09:30:00Z',
    guestName: 'Анна Петрова',
    phone: '+79001234567',
  },
  {
    id: 'meeting-2',
    meetingTypeId: 'consultation',
    meetingTypeName: 'Консультация',
    start: '2026-12-12T07:00:00Z',
    end: '2026-12-12T08:00:00Z',
    guestName: 'Илья Соколов',
    phone: '+79002345678',
  },
]

type MeetingTypesOption = MeetingType[] | 'error' | 'pending'
type OwnerMeetingsOption = OwnerMeeting[] | 'error' | 'pending'

type AvailabilityOption = Availability | 'error' | 'pending' | 'not-found'
type BookingOption = 'success' | 'conflict' | 'error' | 'pending'

export interface MockApiOptions {
  owner?: OwnerProfile | 'error'
  /** Сколько первых запросов профиля владельца завершить ошибкой. */
  ownerFailures?: number
  meetingTypes?: MeetingTypesOption
  /** Сколько первых запросов списка завершить ошибкой (для проверки «Повторить»). */
  meetingTypesFailures?: number
  ownerMeetings?: OwnerMeetingsOption
  /** Сколько первых запросов встреч завершить ошибкой (для проверки «Повторить»). */
  ownerMeetingsFailures?: number
  availability?: AvailabilityOption
  /** Сколько первых запросов доступности завершить ошибкой. */
  availabilityFailures?: number
  /** Поведение POST /api/bookings; успешная запись вычитается из доступности. */
  booking?: BookingOption
  /** POST /api/meeting-types никогда не завершится (для проверки ожидания). */
  createPending?: boolean
}

const AVAILABILITY_START = '2026-12-11'

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

function addDays(date: string, days: number): string {
  const value = new Date(`${date}T00:00:00Z`)
  value.setUTCDate(value.getUTCDate() + days)
  return value.toISOString().slice(0, 10)
}

function slot(
  date: string,
  hours: number,
  minutes: number,
  durationMinutes: number,
): Slot {
  const start = new Date(
    `${date}T${pad(hours)}:${pad(minutes)}:00+03:00`,
  )
  const end = new Date(start.getTime() + durationMinutes * 60_000)

  return { start: start.toISOString(), end: end.toISOString() }
}

const INTRO = MEETING_TYPES_FIXTURE[0] as MeetingType

/** 14 дней с 2026-12-11: слоты сегодня и на третий день. */
export const AVAILABILITY_FIXTURE: Availability = {
  meetingType: INTRO,
  days: Array.from({ length: 14 }, (_, index) => {
    const date = addDays(AVAILABILITY_START, index)

    if (index === 0) {
      return {
        date,
        slots: [
          slot(date, 9, 0, 30),
          slot(date, 9, 30, 30),
          slot(date, 10, 0, 30),
        ],
      }
    }

    if (index === 2) {
      return { date, slots: [slot(date, 12, 0, 30), slot(date, 12, 30, 30)] }
    }

    return { date, slots: [] }
  }),
}

/** То же окно, но без единого свободного слота. */
export const EMPTY_AVAILABILITY_FIXTURE: Availability = {
  meetingType: INTRO,
  days: AVAILABILITY_FIXTURE.days.map((day) => ({ ...day, slots: [] })),
}

/**
 * Сегодня один слот, ещё один день со слотами: проверка, что после 409
 * календарь остаётся на дне клика, а не уходит на первый день со слотами.
 */
export const SPARSE_AVAILABILITY_FIXTURE: Availability = {
  meetingType: INTRO,
  days: AVAILABILITY_FIXTURE.days.map((day, index) => {
    if (index === 0) {
      return { date: day.date, slots: day.slots.slice(0, 1) }
    }

    return index === 2 ? day : { date: day.date, slots: [] }
  }),
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function conflictResponse(field: 'id' | 'name', message: string): Response {
  return jsonResponse(
    {
      error: {
        code: 'MEETING_TYPE_EXISTS',
        message,
        fields: { [field]: message },
      },
    },
    409,
  )
}

export function requestUrl(input: RequestInfo | URL): string {
  if (typeof input === 'string') {
    return input
  }

  if (input instanceof URL) {
    return input.toString()
  }

  return input.url
}

function isRequest(input: RequestInfo | URL): input is Request {
  return typeof Request !== 'undefined' && input instanceof Request
}

/** Сгенерированный SDK передаёт `Request` целиком, без второго аргумента. */
export function requestMethod(
  input: RequestInfo | URL,
  init?: RequestInit,
): string {
  const method = init?.method ?? (isRequest(input) ? input.method : 'GET')
  return method.toUpperCase()
}

async function requestBody(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<string> {
  if (init?.body !== undefined && init.body !== null) {
    return typeof init.body === 'string' ? init.body : String(init.body)
  }

  return isRequest(input) ? input.text() : ''
}

/** Мокает `fetch` на публичные эндпоинты API. */
export function mockApi(options: MockApiOptions = {}) {
  const owner = options.owner ?? OWNER_FIXTURE
  const meetingTypesOption = options.meetingTypes ?? MEETING_TYPES_FIXTURE
  const meetingTypes = Array.isArray(meetingTypesOption)
    ? [...meetingTypesOption]
    : []
  const meetingTypesMode = Array.isArray(meetingTypesOption)
    ? 'list'
    : meetingTypesOption
  const ownerMeetingsOption = options.ownerMeetings ?? OWNER_MEETINGS_FIXTURE
  const ownerMeetings = Array.isArray(ownerMeetingsOption)
    ? ownerMeetingsOption
    : []
  const ownerMeetingsMode = Array.isArray(ownerMeetingsOption)
    ? 'list'
    : ownerMeetingsOption
  const availability = options.availability ?? AVAILABILITY_FIXTURE
  const booking = options.booking ?? 'success'
  let failures = options.meetingTypesFailures ?? 0
  let ownerFailures = options.ownerFailures ?? 0
  let availabilityFailures = options.availabilityFailures ?? 0
  let ownerMeetingsFailures = options.ownerMeetingsFailures ?? 0
  const bookedStarts = new Set<string>()

  const fetchMock = vi.fn(
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = requestUrl(input)

      if (url.endsWith('/api/owner/meetings')) {
        if (ownerMeetingsFailures > 0) {
          ownerMeetingsFailures -= 1
          return jsonResponse({}, 500)
        }

        if (ownerMeetingsMode === 'error') {
          return jsonResponse({}, 500)
        }

        if (ownerMeetingsMode === 'pending') {
          return new Promise<Response>(() => {})
        }

        return jsonResponse({ meetings: ownerMeetings })
      }

      if (url.endsWith('/api/owner')) {
        if (ownerFailures > 0) {
          ownerFailures -= 1
          return jsonResponse({}, 500)
        }

        return owner === 'error' ? jsonResponse({}, 500) : jsonResponse(owner)
      }

      if (url.endsWith('/api/bookings') && requestMethod(input, init) === 'POST') {
        if (booking === 'pending') {
          return new Promise<Response>(() => {})
        }

        if (booking === 'error') {
          return jsonResponse({}, 500)
        }

        const request = JSON.parse(
          await requestBody(input, init),
        ) as CreateBookingRequest
        const meetingType = meetingTypes.find(
          (candidate) => candidate.id === request.meetingTypeId,
        )
        bookedStarts.add(request.start)

        if (booking === 'conflict') {
          return jsonResponse(
            {
              error: {
                code: 'SLOT_UNAVAILABLE',
                message: 'Этот слот недоступен.',
              },
            },
            409,
          )
        }

        const end = new Date(
          new Date(request.start).getTime() +
            (meetingType?.durationMinutes ?? 30) * 60_000,
        ).toISOString()
        const created: Booking = {
          id: '11111111-1111-4111-8111-111111111111',
          meetingTypeId: request.meetingTypeId,
          meetingTypeName: meetingType?.name ?? request.meetingTypeId,
          start: request.start,
          end,
          guestName: request.guestName.trim(),
          phone: request.phone.replace(/[^\d+]/g, ''),
          createdAt: '2026-12-11T05:00:00Z',
        }

        return jsonResponse(created, 201)
      }

      if (
        url.endsWith('/api/meeting-types') &&
        requestMethod(input, init) === 'POST'
      ) {
        if (options.createPending) {
          return new Promise<Response>(() => {})
        }

        const payload = JSON.parse(
          await requestBody(input, init),
        ) as MeetingType
        const id = payload.id.trim()
        const name = payload.name.trim()

        if (meetingTypes.some((meetingType) => meetingType.id === id)) {
          return conflictResponse('id', 'Такой идентификатор уже занят')
        }

        if (
          meetingTypes.some(
            (meetingType) =>
              meetingType.name.trim().toLowerCase() === name.toLowerCase(),
          )
        ) {
          return conflictResponse('name', 'Тип с таким названием уже есть')
        }

        const created: MeetingType = {
          id,
          name,
          description: payload.description.trim(),
          durationMinutes: payload.durationMinutes,
        }
        meetingTypes.push(created)

        return jsonResponse(created, 201)
      }

      if (url.endsWith('/api/meeting-types')) {
        if (failures > 0) {
          failures -= 1
          return jsonResponse({}, 500)
        }

        if (meetingTypesMode === 'error') {
          return jsonResponse({}, 500)
        }

        if (meetingTypesMode === 'pending') {
          return new Promise<Response>(() => {})
        }

        const sorted = [...meetingTypes].sort(
          (left, right) => left.durationMinutes - right.durationMinutes,
        )

        return jsonResponse({ meetingTypes: sorted })
      }

      const availabilityMatch =
        /\/api\/meeting-types\/([^/]+)\/availability$/.exec(url)

      if (availabilityMatch) {
        const id = decodeURIComponent(availabilityMatch[1] ?? '')

        if (availabilityFailures > 0) {
          availabilityFailures -= 1
          return jsonResponse({}, 500)
        }

        if (availability === 'error') {
          return jsonResponse({}, 500)
        }

        if (availability === 'pending') {
          return new Promise<Response>(() => {})
        }

        if (availability === 'not-found' || availability.meetingType.id !== id) {
          return jsonResponse(
            {
              error: {
                code: 'MEETING_TYPE_NOT_FOUND',
                message: 'Тип встречи не найден.',
              },
            },
            404,
          )
        }

        const days = availability.days.map((day) => ({
          ...day,
          slots: day.slots.filter((slot) => !bookedStarts.has(slot.start)),
        }))

        return jsonResponse({ ...availability, days })
      }

      throw new Error(`Unexpected request: ${url}`)
    },
  )

  vi.stubGlobal('fetch', fetchMock)

  return fetchMock
}
