import type { components } from '../src/shared/api.types.ts'
import {
  BOOKING_WINDOW_DAYS,
  SLOT_STEP_MINUTES,
  TIME_ZONE,
  WORKDAY_END,
  WORKDAY_START,
} from './domain.ts'
import type { BookingInterval, MeetingType } from './store.ts'

type Day = components['schemas']['Day']
type Slot = components['schemas']['Slot']

/**
 * Считает свободные слоты типа встречи на окно записи.
 *
 * Окно — московские `today … today + 13`; старты по 30-минутной сетке от 09:00,
 * конец не позже 18:00. Слот скрыт, если он уже начался или пересекается
 * с записью: интервалы полуоткрытые `[start, end)`, смежность разрешена.
 */
export function computeAvailability(
  meetingType: MeetingType,
  bookings: readonly BookingInterval[],
  now: Temporal.Instant,
): Day[] {
  const today = now.toZonedDateTimeISO(TIME_ZONE).toPlainDate()
  const workdayStart = Temporal.PlainTime.from(WORKDAY_START)
  const workdayEnd = Temporal.PlainTime.from(WORKDAY_END)
  const busy = bookings.map((booking) => ({
    start: Temporal.Instant.from(booking.start),
    end: Temporal.Instant.from(booking.end),
  }))

  const days: Day[] = []

  for (let offset = 0; offset < BOOKING_WINDOW_DAYS; offset += 1) {
    const date = today.add({ days: offset })
    const dayStart = date.toZonedDateTime({
      timeZone: TIME_ZONE,
      plainTime: workdayStart,
    })
    const dayEnd = date.toZonedDateTime({
      timeZone: TIME_ZONE,
      plainTime: workdayEnd,
    })
    const slots: Slot[] = []

    for (let step = 0; ; step += 1) {
      const start = dayStart.add({ minutes: SLOT_STEP_MINUTES * step })
      const end = start.add({ minutes: meetingType.durationMinutes })

      if (Temporal.ZonedDateTime.compare(end, dayEnd) > 0) {
        break
      }

      const slotStart = start.toInstant()
      const slotEnd = end.toInstant()

      if (Temporal.Instant.compare(slotStart, now) <= 0) {
        continue
      }

      const overlaps = busy.some(
        (booking) =>
          Temporal.Instant.compare(slotStart, booking.end) < 0 &&
          Temporal.Instant.compare(booking.start, slotEnd) < 0,
      )

      if (!overlaps) {
        slots.push({ start: slotStart.toString(), end: slotEnd.toString() })
      }
    }

    days.push({ date: date.toString(), slots })
  }

  return days
}
