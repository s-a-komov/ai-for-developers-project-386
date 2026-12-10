import Fastify, { type FastifyInstance } from 'fastify'

import type { components } from '../src/shared/api.types.ts'
import { OWNER_PROFILE } from './domain.ts'
import { createSeededStore } from './seed.ts'
import { listMeetingTypes, type Store } from './store.ts'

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

  return app
}
