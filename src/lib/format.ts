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
