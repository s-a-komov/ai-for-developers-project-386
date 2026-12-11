import {
  BOOKING_WINDOW_DAYS,
  SLOT_STEP_MINUTES,
  TIME_ZONE,
  WORKDAY_END,
  WORKDAY_START,
} from './domain.ts'
import type { BookingInterval } from './store.ts'

/** Полуоткрытый интервал `[start, end)` в моментах времени. */
export interface SlotInterval {
  start: Temporal.Instant
  end: Temporal.Instant
}

/** Московская календарная дата момента. */
export function moscowToday(now: Temporal.Instant): Temporal.PlainDate {
  return now.toZonedDateTimeISO(TIME_ZONE).toPlainDate()
}

/** Даты окна записи: московские `today … today + 13`. */
export function bookingWindow(now: Temporal.Instant): Temporal.PlainDate[] {
  const today = moscowToday(now)

  return Array.from({ length: BOOKING_WINDOW_DAYS }, (_, offset) =>
    today.add({ days: offset }),
  )
}

function moscowTime(
  date: Temporal.PlainDate,
  time: string,
): Temporal.ZonedDateTime {
  return date.toZonedDateTime({
    timeZone: TIME_ZONE,
    plainTime: Temporal.PlainTime.from(time),
  })
}

/** Границы рабочего дня `[09:00, 18:00)` в московской зоне. */
export function workdayBounds(date: Temporal.PlainDate): {
  start: Temporal.ZonedDateTime
  end: Temporal.ZonedDateTime
} {
  return {
    start: moscowTime(date, WORKDAY_START),
    end: moscowTime(date, WORKDAY_END),
  }
}

/** Старт сетки: `step`-й 30-минутный шаг от начала рабочего дня. */
export function gridStart(
  dayStart: Temporal.ZonedDateTime,
  step: number,
): Temporal.ZonedDateTime {
  return dayStart.add({ minutes: SLOT_STEP_MINUTES * step })
}

/** Старт не по 30-минутной сетке: минуты и любые дробные части секунды. */
export function isOffGrid(start: Temporal.ZonedDateTime): boolean {
  return (
    start.minute % SLOT_STEP_MINUTES !== 0 ||
    start.second !== 0 ||
    start.millisecond !== 0 ||
    start.microsecond !== 0 ||
    start.nanosecond !== 0
  )
}

/** Старт уже наступил (слот скрыт/недоступен). */
export function hasStarted(
  start: Temporal.ZonedDateTime,
  now: Temporal.Instant,
): boolean {
  return Temporal.Instant.compare(start.toInstant(), now) <= 0
}

/** Дата старта входит в окно записи `today … today + 13`. */
export function isWithinWindow(
  start: Temporal.ZonedDateTime,
  now: Temporal.Instant,
): boolean {
  const today = moscowToday(now)
  const lastDay = today.add({ days: BOOKING_WINDOW_DAYS - 1 })
  const date = start.toPlainDate()

  return (
    Temporal.PlainDate.compare(date, today) >= 0 &&
    Temporal.PlainDate.compare(date, lastDay) <= 0
  )
}

/** Слот длительностью `durationMinutes` заканчивается не позже `dayEnd`. */
export function fitsWorkday(
  start: Temporal.ZonedDateTime,
  durationMinutes: number,
  dayEnd: Temporal.ZonedDateTime,
): boolean {
  return (
    Temporal.ZonedDateTime.compare(
      start.add({ minutes: durationMinutes }),
      dayEnd,
    ) <= 0
  )
}

/** Интервал слота `[start, start + duration)` в моментах времени. */
export function slotInterval(
  start: Temporal.ZonedDateTime,
  durationMinutes: number,
): SlotInterval {
  return {
    start: start.toInstant(),
    end: start.add({ minutes: durationMinutes }).toInstant(),
  }
}

/** Полуоткрытые интервалы пересекаются: `a.start < b.end && b.start < a.end`. */
export function overlaps(a: SlotInterval, b: SlotInterval): boolean {
  return (
    Temporal.Instant.compare(a.start, b.end) < 0 &&
    Temporal.Instant.compare(b.start, a.end) < 0
  )
}

/** Занятые интервалы из записей хранилища. */
export function bookingIntervals(
  bookings: readonly BookingInterval[],
): SlotInterval[] {
  return bookings.map((booking) => ({
    start: Temporal.Instant.from(booking.start),
    end: Temporal.Instant.from(booking.end),
  }))
}

/**
 * Старт допустим: по сетке, в окне записи, ещё не начался и слот целиком
 * помещается в рабочий день. Занятость проверяется отдельно, по записям.
 */
export function isSlotStartAllowed(
  start: Temporal.ZonedDateTime,
  durationMinutes: number,
  now: Temporal.Instant,
): boolean {
  if (isOffGrid(start) || !isWithinWindow(start, now) || hasStarted(start, now)) {
    return false
  }

  const { start: dayStart, end: dayEnd } = workdayBounds(start.toPlainDate())

  return (
    Temporal.ZonedDateTime.compare(start, dayStart) >= 0 &&
    fitsWorkday(start, durationMinutes, dayEnd)
  )
}
