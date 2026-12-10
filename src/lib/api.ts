import type { components } from '@/shared/api.types'

export type OwnerProfile = components['schemas']['OwnerProfile']
export type MeetingType = components['schemas']['MeetingType']
export type MeetingTypeList = components['schemas']['MeetingTypeList']
export type Availability = components['schemas']['Availability']
export type Day = components['schemas']['Day']
export type Slot = components['schemas']['Slot']
export type CreateBookingRequest = components['schemas']['CreateBookingRequest']
export type Booking = components['schemas']['Booking']

type ApiErrorBody = components['schemas']['ApiError']

export class ApiError extends Error {
  readonly status: number
  readonly code?: string
  readonly fields?: Record<string, string>

  constructor(status: number, body?: ApiErrorBody) {
    super(body?.error.message ?? `API request failed with status ${status}`)
    this.name = 'ApiError'
    this.status = status
    this.code = body?.error.code
    this.fields = body?.error.fields
  }
}

async function parseResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    let body: ApiErrorBody | undefined
    try {
      const parsed = (await response.json()) as ApiErrorBody
      if (parsed && typeof parsed === 'object' && 'error' in parsed) {
        body = parsed
      }
    } catch {
      // Тело ошибки может быть не JSON; статуса достаточно.
    }

    throw new ApiError(response.status, body)
  }

  return (await response.json()) as T
}

async function getJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(path, {
    signal,
    headers: { Accept: 'application/json' },
  })

  return parseResponse<T>(response)
}

async function postJson<T>(
  path: string,
  body: unknown,
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch(path, {
    method: 'POST',
    signal,
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  })

  return parseResponse<T>(response)
}

export function getOwner(signal?: AbortSignal): Promise<OwnerProfile> {
  return getJson<OwnerProfile>('/api/owner', signal)
}

export async function getMeetingTypes(
  signal?: AbortSignal,
): Promise<MeetingType[]> {
  const response = await getJson<MeetingTypeList>('/api/meeting-types', signal)
  return response.meetingTypes
}

export function getAvailability(
  meetingTypeId: string,
  signal?: AbortSignal,
): Promise<Availability> {
  return getJson<Availability>(
    `/api/meeting-types/${encodeURIComponent(meetingTypeId)}/availability`,
    signal,
  )
}

export function createBooking(
  input: CreateBookingRequest,
  signal?: AbortSignal,
): Promise<Booking> {
  return postJson<Booking>('/api/bookings', input, signal)
}
