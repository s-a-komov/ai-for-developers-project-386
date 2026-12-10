import type { components } from '@/shared/api.types'

export type OwnerProfile = components['schemas']['OwnerProfile']
export type MeetingType = components['schemas']['MeetingType']
export type MeetingTypeList = components['schemas']['MeetingTypeList']
export type Availability = components['schemas']['Availability']
export type Day = components['schemas']['Day']
export type Slot = components['schemas']['Slot']

export class ApiError extends Error {
  readonly status: number

  constructor(status: number) {
    super(`API request failed with status ${status}`)
    this.name = 'ApiError'
    this.status = status
  }
}

async function getJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(path, {
    signal,
    headers: { Accept: 'application/json' },
  })

  if (!response.ok) {
    throw new ApiError(response.status)
  }

  return (await response.json()) as T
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
