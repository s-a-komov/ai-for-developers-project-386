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
import { OWNER_PROFILE } from './domain.ts'
import { createSeededStore } from './seed.ts'
import {
  addMeetingType,
  findMeetingType,
  findMeetingTypeConflict,
  listMeetingTypes,
  type Store,
} from './store.ts'

type Availability = components['schemas']['Availability']
type MeetingTypeList = components['schemas']['MeetingTypeList']
type ApiErrorResponse = components['schemas']['ApiErrorResponse']

export interface AppOptions {
  /** Чистое или заранее подготовленное хранилище для тестов. */
  store?: Store
  /** Фиксированное время для тестов; по умолчанию — текущий момент. */
  now?: () => Temporal.Instant
}

/** Фабрика приложения: тесты поднимают сервер через `inject` без реального порта. */
export function createApp(options: AppOptions = {}): FastifyInstance {
  const store = options.store ?? createSeededStore()
  const clock = options.now ?? (() => Temporal.Now.instant())
  const app = Fastify({ logger: false })

  app.decorate('clock', clock)

  app.setErrorHandler((error: FastifyError, _request, reply) => {
    if (error.code === 'FST_ERR_CTP_INVALID_JSON_BODY') {
      reply.code(400).send({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Некорректное тело запроса.',
          fields: {},
        },
      } satisfies ApiErrorResponse)
      return
    }

    reply.send(error)
  })

  app.get('/api/owner', async () => OWNER_PROFILE)

  app.get('/api/meeting-types', async (): Promise<MeetingTypeList> => ({
    meetingTypes: listMeetingTypes(store),
  }))

  app.get<{ Params: { id: string } }>(
    '/api/meeting-types/:id/availability',
    async (request, reply) => {
      const meetingType = findMeetingType(store, request.params.id)

      if (!meetingType) {
        reply.code(404)
        return {
          error: {
            code: 'MEETING_TYPE_NOT_FOUND',
            message: 'Тип встречи не найден.',
          },
        } satisfies ApiErrorResponse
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

      return {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Проверьте поля формы.',
          fields: validation.fields,
        },
      } satisfies ApiErrorResponse
    }

    const conflict = findMeetingTypeConflict(store, validation.meetingType)

    if (conflict) {
      reply.code(409)
      const message =
        conflict === 'id'
          ? MEETING_TYPE_MESSAGES.idTaken
          : MEETING_TYPE_MESSAGES.nameTaken

      return {
        error: {
          code: 'MEETING_TYPE_EXISTS',
          message,
          fields: { [conflict]: message },
        },
      } satisfies ApiErrorResponse
    }

    reply.code(201)
    return addMeetingType(store, validation.meetingType)
  })

  return app
}
