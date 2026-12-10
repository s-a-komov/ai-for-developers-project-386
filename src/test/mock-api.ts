import { vi } from 'vitest'

import type { MeetingType, OwnerProfile } from '@/lib/api'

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

type MeetingTypesOption = MeetingType[] | 'error' | 'pending'

export interface MockApiOptions {
  owner?: OwnerProfile | 'error'
  meetingTypes?: MeetingTypesOption
  /** Сколько первых запросов списка завершить ошибкой (для проверки «Повторить»). */
  meetingTypesFailures?: number
  /** POST /api/meeting-types никогда не завершится (для проверки ожидания). */
  createPending?: boolean
}

function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response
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

function requestUrl(input: RequestInfo | URL): string {
  if (typeof input === 'string') {
    return input
  }

  if (input instanceof URL) {
    return input.toString()
  }

  return input.url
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
  let failures = options.meetingTypesFailures ?? 0

  const fetchMock = vi.fn(
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = requestUrl(input)

      if (url.endsWith('/api/owner')) {
        return owner === 'error' ? jsonResponse({}, 500) : jsonResponse(owner)
      }

      if (
        url.endsWith('/api/meeting-types') &&
        init?.method === 'POST'
      ) {
        if (options.createPending) {
          return new Promise<Response>(() => {})
        }

        const payload = JSON.parse(String(init.body)) as MeetingType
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

        return jsonResponse({ meetingTypes })
      }

      throw new Error(`Unexpected request: ${url}`)
    },
  )

  vi.stubGlobal('fetch', fetchMock)

  return fetchMock
}
