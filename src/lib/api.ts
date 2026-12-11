import type { components } from '@/shared/api.types'

export type OwnerProfile = components['schemas']['OwnerProfile']
export type MeetingType = components['schemas']['MeetingType']
export type MeetingTypeList = components['schemas']['MeetingTypeList']
export type Availability = components['schemas']['Availability']
export type Day = components['schemas']['Day']
export type Slot = components['schemas']['Slot']
export type CreateBookingRequest = components['schemas']['CreateBookingRequest']
export type Booking = components['schemas']['Booking']
export type OwnerMeeting = components['schemas']['OwnerMeeting']
export type OwnerMeetingList = components['schemas']['OwnerMeetingList']
export type CreateMeetingTypeRequest =
  components['schemas']['CreateMeetingTypeRequest']

type ApiErrorBody = components['schemas']['ApiErrorResponse']

export interface ApiErrorDetails {
  code?: string
  message?: string
  fields?: Record<string, string>
}

export class ApiError extends Error {
  readonly status: number
  readonly code?: string
  readonly fields?: Record<string, string>

  constructor(status: number, details: ApiErrorDetails = {}) {
    super(details.message ?? `API request failed with status ${status}`)
    this.name = 'ApiError'
    this.status = status
    this.code = details.code
    this.fields = details.fields
  }
}

async function readError(response: Response): Promise<ApiErrorDetails> {
  try {
    const body = (await response.json()) as Partial<ApiErrorBody>
    const error = body.error

    if (error) {
      return {
        code: error.code,
        message: error.message,
        fields: error.fields,
      }
    }
  } catch {
    // Тело ошибки может быть не JSON: оставляем только статус.
  }

  return {}
}

async function getJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(path, {
    signal,
    headers: { Accept: 'application/json' },
  })

  if (!response.ok) {
    throw new ApiError(response.status, await readError(response))
  }

  return (await response.json()) as T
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

  if (!response.ok) {
    throw new ApiError(response.status, await readError(response))
  }

  return (await response.json()) as T
}

export function getOwner(signal?: AbortSignal): Promise<OwnerProfile> {
  return getJson<OwnerProfile>('/api/owner', signal)
}

export async function getOwnerMeetings(
  signal?: AbortSignal,
): Promise<OwnerMeeting[]> {
  const response = await getJson<OwnerMeetingList>(
    '/api/owner/meetings',
    signal,
  )
  return response.meetings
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

export function createMeetingType(
  input: CreateMeetingTypeRequest,
): Promise<MeetingType> {
  return postJson<MeetingType>('/api/meeting-types', input)
}
