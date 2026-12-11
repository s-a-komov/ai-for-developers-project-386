import {
  apiCreateBooking,
  apiCreateMeetingType,
  apiGetMeetingTypeAvailability,
  apiGetOwner,
  apiListMeetingTypes,
  apiListOwnerMeetings,
  type ApiErrorResponse,
  type Availability,
  type Booking,
  type CreateBookingRequest,
  type CreateMeetingTypeRequest,
  type Day,
  type MeetingType,
  type MeetingTypeList,
  type OwnerMeeting,
  type OwnerMeetingList,
  type OwnerProfile,
  type Slot,
} from '@/client'
import { client } from '@/client/client.gen'

export type {
  Availability,
  Booking,
  CreateBookingRequest,
  CreateMeetingTypeRequest,
  Day,
  MeetingType,
  MeetingTypeList,
  OwnerMeeting,
  OwnerMeetingList,
  OwnerProfile,
  Slot,
}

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

/**
 * Let the generated client build absolute same-origin URLs: in the browser the
 * `/api` requests still go through the Vite proxy, and under jsdom `fetch`
 * receives a URL it can parse.
 */
const origin = typeof window === 'undefined' ? '' : window.location.origin
client.setConfig({ baseUrl: origin })

type SdkResult<T> = Promise<{
  data?: T
  error?: unknown
  response?: Response
}>

function toApiError(response: Response, body: unknown): ApiError {
  const error =
    typeof body === 'object' && body !== null
      ? (body as Partial<ApiErrorResponse>).error
      : undefined

  return new ApiError(response.status, {
    code: error?.code,
    message: error?.message,
    fields: error?.fields,
  })
}

/**
 * Adapts the generated SDK result to the public API: resolves the response body
 * or throws `ApiError` for HTTP failures. Network and abort errors are rethrown
 * unchanged, so callers keep the usual `AbortError` semantics.
 */
async function unwrap<T>(result: SdkResult<T>): Promise<T> {
  const { data, error, response } = await result

  if (error !== undefined) {
    if (response === undefined) {
      throw error
    }

    throw toApiError(response, error)
  }

  return data as T
}

export function getOwner(signal?: AbortSignal): Promise<OwnerProfile> {
  return unwrap(apiGetOwner({ signal }))
}

export async function getOwnerMeetings(
  signal?: AbortSignal,
): Promise<OwnerMeeting[]> {
  const response = await unwrap(apiListOwnerMeetings({ signal }))
  return response.meetings
}

export async function getMeetingTypes(
  signal?: AbortSignal,
): Promise<MeetingType[]> {
  const response = await unwrap(apiListMeetingTypes({ signal }))
  return response.meetingTypes
}

export function getAvailability(
  meetingTypeId: string,
  signal?: AbortSignal,
): Promise<Availability> {
  return unwrap(
    apiGetMeetingTypeAvailability({
      path: { id: meetingTypeId },
      signal,
    }),
  )
}

export function createBooking(
  input: CreateBookingRequest,
  signal?: AbortSignal,
): Promise<Booking> {
  return unwrap(apiCreateBooking({ body: input, signal }))
}

export function createMeetingType(
  input: CreateMeetingTypeRequest,
): Promise<MeetingType> {
  return unwrap(apiCreateMeetingType({ body: input }))
}
