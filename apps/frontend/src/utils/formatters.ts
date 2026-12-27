/**
 * Number & Currency Formatting Utilities
 * Adheres to formatting rules in AGENTS.md (no excessive decimals, compact format).
 */

export function formatCompactNumber(val: number): string {
  if (isNaN(val) || val === null || val === undefined) return '0'
  if (val >= 1_000_000_000) return `${(val / 1_000_000_000).toFixed(1)}B`
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(1)}M`
  if (val >= 1_000) return `${(val / 1_000).toFixed(0)}k`
  return Math.round(val).toString()
}

export function formatCurrencyBRL(val: number): string {
  if (isNaN(val) || val === null || val === undefined) return 'R$ 0'
  return `R$ ${formatCompactNumber(val)}`
}

export function formatCurrencyEUR(val: number): string {
  if (isNaN(val) || val === null || val === undefined) return '€ 0'
  return `€ ${formatCompactNumber(val)}`
}

/** Dates are stored in UTC; reading them locally could show the previous month. */
export function formatMonthYear(iso: string, locale: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString(locale, { month: 'short', year: 'numeric', timeZone: 'UTC' })
}

/** Parts of a career date in the given language, always read in UTC. */
export function formatDatePart(
  iso: string,
  locale: string,
  options: Intl.DateTimeFormatOptions,
): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString(locale, { ...options, timeZone: 'UTC' })
}
