import Fastify, { type FastifyInstance } from 'fastify'

import type { components } from '../src/shared/api.types.ts'
import { computeAvailability } from './availability.ts'
import { OWNER_PROFILE } from './domain.ts'
import { createSeededStore } from './seed.ts'
import {
  findMeetingType,
  listMeetingTypes,
  type Store,
} from './store.ts'

type ApiError = components['schemas']['ApiError']
type Availability = components['schemas']['Availability']
type MeetingTypeList = components['schemas']['MeetingTypeList']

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
        } satisfies ApiError
      }

      return {
        meetingType,
        days: computeAvailability(meetingType, store.bookings, clock()),
      } satisfies Availability
    },
  )

  return app
}
