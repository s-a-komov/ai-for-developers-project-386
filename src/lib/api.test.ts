import { afterEach, describe, expect, it, vi } from 'vitest'

import { ApiError, getMeetingTypes, getOwner } from '@/lib/api'

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('клиент API поверх сгенерированного SDK', () => {
  it('превращает тело ошибки API в ApiError со status, code и fields', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        jsonResponse(
          {
            error: {
              code: 'MEETING_TYPE_EXISTS',
              message: 'Такой идентификатор уже занят',
              fields: { id: 'Такой идентификатор уже занят' },
            },
          },
          409,
        ),
      ),
    )

    const error = await getOwner().catch((reason: unknown) => reason)

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({
      status: 409,
      code: 'MEETING_TYPE_EXISTS',
      message: 'Такой идентификатор уже занят',
      fields: { id: 'Такой идентификатор уже занят' },
    })
  })

  it('пробрасывает AbortError, не заворачивая его в ApiError', async () => {
    const controller = new AbortController()
    const fetchMock = vi.fn(
      (request: Request) =>
        new Promise<Response>((_resolve, reject) => {
          const abort = () => {
            reject(new DOMException('The operation was aborted.', 'AbortError'))
          }

          if (request.signal.aborted) {
            abort()
            return
          }

          request.signal.addEventListener('abort', abort)
        }),
    )
    vi.stubGlobal('fetch', fetchMock)

    const pending = getMeetingTypes(controller.signal)
    controller.abort()

    await expect(pending).rejects.toMatchObject({ name: 'AbortError' })
  })

  it('пробрасывает сетевую ошибку без обёртки', async () => {
    const networkError = new TypeError('Failed to fetch')
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw networkError
      }),
    )

    await expect(getMeetingTypes()).rejects.toBe(networkError)
  })
})
