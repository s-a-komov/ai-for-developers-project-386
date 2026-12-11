import type { components } from '../src/shared/api.types.ts'
import {
  bookingIntervals,
  bookingWindow,
  fitsWorkday,
  gridStart,
  hasStarted,
  overlaps,
  slotInterval,
  workdayBounds,
} from './schedule.ts'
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
  const busy = bookingIntervals(bookings)

  return bookingWindow(now).map((date) => {
    const { start: dayStart, end: dayEnd } = workdayBounds(date)
    const slots: Slot[] = []

    for (let step = 0; ; step += 1) {
      const start = gridStart(dayStart, step)

      if (!fitsWorkday(start, meetingType.durationMinutes, dayEnd)) {
        break
      }

      const slot = slotInterval(start, meetingType.durationMinutes)

      if (hasStarted(start, now)) {
        continue
      }

      if (busy.some((booking) => overlaps(slot, booking))) {
        continue
      }

      slots.push({ start: slot.start.toString(), end: slot.end.toString() })
    }

    return { date: date.toString(), slots }
  })
}
