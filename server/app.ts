import Fastify, {
  type FastifyError,
  type FastifyInstance,
} from 'fastify'

import type { components } from '../src/shared/api.types.ts'
import {
  MEETING_TYPE_MESSAGES,
  validateCreateMeetingType,
} from '../src/shared/meeting-type.ts'
import { computeAvailability } from './availability.ts'
import { attemptBooking, validateBookingRequest } from './booking.ts'
import { OWNER_PROFILE } from './domain.ts'
import { listOwnerMeetings } from './owner-meetings.ts'
import { createSeededStore, seedDemoBookings } from './seed.ts'
import {
  addMeetingType,
  findMeetingType,
  findMeetingTypeConflict,
  listMeetingTypes,
  type Store,
} from './store.ts'

type Availability = components['schemas']['Availability']
type Booking = components['schemas']['Booking']
type MeetingTypeList = components['schemas']['MeetingTypeList']
type OwnerMeetingList = components['schemas']['OwnerMeetingList']
type ApiErrorResponse = components['schemas']['ApiErrorResponse']

function apiError(
  code: string,
  message: string,
  fields?: Record<string, string>,
): ApiErrorResponse {
  return { error: { code, message, ...(fields ? { fields } : {}) } }
}

export interface AppOptions {
  /** Чистое или заранее подготовленное хранилище для тестов. */
  store?: Store
  /** Фиксированное время для тестов; по умолчанию — текущий момент. */
  now?: () => Temporal.Instant
  /**
   * Посев трёх демо-записей относительно московского «сегодня».
   * Включается на старте сервера; тесты по умолчанию работают без него.
   */
  seedDemoBookings?: boolean
}

/** Фабрика приложения: тесты поднимают сервер через `inject` без реального порта. */
export function createApp(options: AppOptions = {}): FastifyInstance {
  const store = options.store ?? createSeededStore()
  const clock = options.now ?? (() => Temporal.Now.instant())
  const app = Fastify({ logger: false })

  if (options.seedDemoBookings) {
    seedDemoBookings(store, clock())
  }

  app.decorate('clock', clock)

  app.setErrorHandler((error: FastifyError, _request, reply) => {
    if (
      error.code === 'FST_ERR_CTP_INVALID_JSON_BODY' ||
      error.code === 'FST_ERR_CTP_EMPTY_JSON_BODY'
    ) {
      reply
        .code(400)
        .send(
          apiError('VALIDATION_ERROR', 'Некорректное тело запроса.', {}),
        )
      return
    }

    reply.send(error)
  })

  app.get('/api/owner', async () => OWNER_PROFILE)

  app.get(
    '/api/owner/meetings',
    async (): Promise<OwnerMeetingList> => ({
      meetings: listOwnerMeetings(store, clock()),
    }),
  )

  app.get('/api/meeting-types', async (): Promise<MeetingTypeList> => ({
    meetingTypes: listMeetingTypes(store),
  }))

  app.get<{ Params: { id: string } }>(
    '/api/meeting-types/:id/availability',
    async (request, reply) => {
      const meetingType = findMeetingType(store, request.params.id)

      if (!meetingType) {
        reply.code(404)
        return apiError('MEETING_TYPE_NOT_FOUND', 'Тип встречи не найден.')
      }

      return {
        meetingType,
        days: computeAvailability(meetingType, store.bookings, clock()),
      } satisfies Availability
    },
  )

  app.post('/api/meeting-types', async (request, reply) => {
    const validation = validateCreateMeetingType(request.body)

    if (!validation.ok) {
      reply.code(400)

      return apiError(
        'VALIDATION_ERROR',
        'Проверьте поля формы.',
        validation.fields,
      )
    }

    const conflict = findMeetingTypeConflict(store, validation.meetingType)

    if (conflict) {
      reply.code(409)
      const message =
        conflict === 'id'
          ? MEETING_TYPE_MESSAGES.idTaken
          : MEETING_TYPE_MESSAGES.nameTaken

      return apiError('MEETING_TYPE_EXISTS', message, { [conflict]: message })
    }

    reply.code(201)
    return addMeetingType(store, validation.meetingType)
  })

  app.post<{ Body: unknown }>('/api/bookings', (request, reply) => {
    const validation = validateBookingRequest(request.body)

    if (!validation.ok) {
      reply.code(400)
      return apiError(
        'VALIDATION_ERROR',
        'Проверьте заполнение полей.',
        validation.fields,
      )
    }

    const meetingType = findMeetingType(
      store,
      validation.input.meetingTypeId,
    )

    if (!meetingType) {
      reply.code(404)
      return apiError('MEETING_TYPE_NOT_FOUND', 'Тип встречи не найден.')
    }

    const booking: Booking | null = attemptBooking(
      store,
      meetingType,
      validation.input,
      clock(),
    )

    if (!booking) {
      reply.code(409)
      return apiError(
        'SLOT_UNAVAILABLE',
        'Этот слот недоступен. Выберите другое время.',
      )
    }

    reply.code(201)
    return booking
  })

  return app
}
