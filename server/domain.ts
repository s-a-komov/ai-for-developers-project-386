import type { components } from '../src/shared/api.types.ts'

type OwnerProfile = components['schemas']['OwnerProfile']

export const TIME_ZONE = 'Europe/Moscow'
export const WORKDAY_START = '09:00'
export const WORKDAY_END = '18:00'
export const SLOT_STEP_MINUTES = 30
export const BOOKING_WINDOW_DAYS = 14

export const OWNER_PROFILE = {
  name: 'Алексей Смирнов',
  timezone: TIME_ZONE,
  workdayStart: WORKDAY_START,
  workdayEnd: WORKDAY_END,
  slotStepMinutes: SLOT_STEP_MINUTES,
  bookingWindowDays: BOOKING_WINDOW_DAYS,
} satisfies OwnerProfile
