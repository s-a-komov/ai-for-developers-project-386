import { createApp } from './app.ts'

const port = Number(process.env.PORT ?? 3000)
const host = process.env.HOST ?? '127.0.0.1'

const app = createApp({ seedDemoBookings: true })

try {
  await app.listen({ port, host })
} catch (error) {
  console.error(error)
  process.exit(1)
}
