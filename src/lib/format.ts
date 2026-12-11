const MOSCOW_TIME_ZONE = 'Europe/Moscow'

const timeFormatter = new Intl.DateTimeFormat('ru-RU', {
  timeZone: MOSCOW_TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

const longDateFormatter = new Intl.DateTimeFormat('ru-RU', {
  timeZone: MOSCOW_TIME_ZONE,
  day: 'numeric',
  month: 'long',
})

const dateKeyFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: MOSCOW_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

/** Московская календарная дата момента, `YYYY-MM-DD`. */
export function formatMoscowDateKey(iso: string): string {
  const parts = dateKeyFormatter.formatToParts(new Date(iso))
  const year = parts.find((part) => part.type === 'year')?.value ?? ''
  const month = parts.find((part) => part.type === 'month')?.value ?? ''
  const day = parts.find((part) => part.type === 'day')?.value ?? ''

  return `${year}-${month}-${day}`
}

/** Время слота по Москве, например `09:30`. */
export function formatMoscowTime(iso: string): string {
  return timeFormatter.format(new Date(iso))
}

/** Московская дата без года, например `13 декабря`. */
export function formatMoscowDate(date: string): string {
  return longDateFormatter.format(new Date(`${date}T12:00:00Z`))
}

/** Разбирает `YYYY-MM-DD` в локальную дату для `react-day-picker`. */
export function parseDateKey(date: string): Date {
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number)
  return new Date(year, month - 1, day)
}

/** Обратное преобразование даты календаря в `YYYY-MM-DD`. */
export function toDateKey(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/** Прибавляет дни к `YYYY-MM-DD`, не завися от часового пояса устройства. */
export function addDaysToDateKey(date: string, days: number): string {
  const value = new Date(`${date}T00:00:00Z`)
  value.setUTCDate(value.getUTCDate() + days)
  return value.toISOString().slice(0, 10)
}

/** Заголовок выбранного дня: «Сегодня», «Завтра» или дата. */
export function formatDayLabel(date: string, windowStart: string): string {
  if (date === windowStart) {
    return 'Сегодня'
  }

  if (date === addDaysToDateKey(windowStart, 1)) {
    return 'Завтра'
  }

  return formatMoscowDate(date)
}

/** Длительность в минутах с правильным русским окончанием. */
export function formatDuration(minutes: number): string {
  const lastDigit = minutes % 10
  const lastTwoDigits = minutes % 100

  if (lastDigit === 1 && lastTwoDigits !== 11) {
    return `${minutes} минута`
  }

  if (
    lastDigit >= 2 &&
    lastDigit <= 4 &&
    (lastTwoDigits < 12 || lastTwoDigits > 14)
  ) {
    return `${minutes} минуты`
  }

  return `${minutes} минут`
}
