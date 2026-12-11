import path from 'node:path'

import fastifyStatic from '@fastify/static'

import { createApp } from './app.ts'

const port = Number(process.env.PORT ?? 3000)
const host = process.env.HOST ?? '0.0.0.0'
const dist = path.resolve(import.meta.dirname, '..', 'dist')

const app = createApp({ seedDemoBookings: true })

await app.register(fastifyStatic, {
  root: dist,
  wildcard: false,
})

app.setNotFoundHandler((request, reply) => {
  if (request.url.startsWith('/api/')) {
    reply.code(404).send({
      error: { code: 'NOT_FOUND', message: 'Маршрут не найден.' },
    })
    return
  }

  return reply.sendFile('index.html')
})

try {
  await app.listen({ port, host })
} catch (error) {
  console.error(error)
  process.exit(1)
}
