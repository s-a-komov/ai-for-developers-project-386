import type { components } from '../src/shared/api.types.ts'
import { findMeetingType, type Store } from './store.ts'

type OwnerMeeting = components['schemas']['OwnerMeeting']

/**
 * Записи владельца с `end > now`: прошедшие и закончившиеся ровно сейчас скрыты,
 * идущая встреча остаётся. Порядок — по возрастанию начала.
 */
export function listOwnerMeetings(
  store: Store,
  now: Temporal.Instant,
): OwnerMeeting[] {
  return store.bookings
    .filter(
      (booking) =>
        Temporal.Instant.compare(Temporal.Instant.from(booking.end), now) > 0,
    )
    .sort((left, right) =>
      Temporal.Instant.compare(
        Temporal.Instant.from(left.start),
        Temporal.Instant.from(right.start),
      ),
    )
    .map((booking) => ({
      id: booking.id,
      meetingTypeId: booking.meetingTypeId,
      meetingTypeName:
        findMeetingType(store, booking.meetingTypeId)?.name ??
        booking.meetingTypeId,
      start: booking.start,
      end: booking.end,
      guestName: booking.guestName,
      phone: booking.phone,
    }))
}
