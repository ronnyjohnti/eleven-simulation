/**
 * Advances an ISO date string by a specific number of days using pure UTC arithmetic,
 * preventing any daylight saving time (DST) or local timezone drift.
 */
export function advanceDateByDaysUtc(dateIso: string, days: number): string {
  const d = new Date(dateIso)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString()
}
