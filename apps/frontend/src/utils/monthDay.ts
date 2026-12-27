/** `MM-DD`, as databases keep the days of a season, shown as `DD/MM`. */
export function toDayMonth(monthDay: string | undefined): string {
  return monthDay ? monthDay.split('-').reverse().join('/') : ''
}

/** The `MM-DD` of a typed `DD/MM`, or null when there is no such day in every year. */
export function toMonthDay(text: string): string | null {
  const [, day, month] = /^\s*(\d{1,2})\s*[/.-]\s*(\d{1,2})\s*$/.exec(text) ?? []
  if (!day || !month) return null
  const date = new Date(Date.UTC(2001, Number(month) - 1, Number(day)))
  if (date.getUTCMonth() !== Number(month) - 1 || date.getUTCDate() !== Number(day)) return null
  return `${month.padStart(2, '0')}-${day.padStart(2, '0')}`
}
