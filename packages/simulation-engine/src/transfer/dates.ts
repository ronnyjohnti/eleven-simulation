import type { TransferNotice } from '@eleven/shared-types'
import { SeededRandom } from '../utils/rng'

const ISO_DATE_PREFIX_RE = /^(\d{4})-(\d{2})-(\d{2})(?:$|T)/

/**
 * Parses a career ISO date string into UTC year, month (1-12), and day (1-31).
 * Returns null if the string is not a valid calendar date.
 */
export function parseCareerDateParts(
  dateStr: string,
): { year: number; month: number; day: number } | null {
  const trimmed = dateStr.trim()
  const match = ISO_DATE_PREFIX_RE.exec(trimmed)
  if (match) {
    const year = Number(match[1])
    const month = Number(match[2])
    const day = Number(match[3])
    const check = new Date(Date.UTC(year, month - 1, day))
    if (
      check.getUTCFullYear() === year &&
      check.getUTCMonth() === month - 1 &&
      check.getUTCDate() === day
    ) {
      return { year, month, day }
    }
    return null
  }
  const timestamp = Date.parse(trimmed)
  if (Number.isNaN(timestamp)) return null
  const parsed = new Date(timestamp)
  return {
    year: parsed.getUTCFullYear(),
    month: parsed.getUTCMonth() + 1,
    day: parsed.getUTCDate(),
  }
}

export function isValidCareerDate(dateStr: string): boolean {
  return parseCareerDateParts(dateStr) !== null
}

/**
 * Normalizes any valid career ISO date string to `YYYY-MM-DD` (UTC).
 */
export function toCareerDateKey(dateStr: string): string {
  const parts = parseCareerDateParts(dateStr)
  if (!parts) {
    throw new Error(`Invalid career date: "${dateStr}"`)
  }
  const y = String(parts.year).padStart(4, '0')
  const m = String(parts.month).padStart(2, '0')
  const d = String(parts.day).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function compareCareerDates(a: string, b: string): number {
  const keyA = toCareerDateKey(a)
  const keyB = toCareerDateKey(b)
  if (keyA < keyB) return -1
  if (keyA > keyB) return 1
  return 0
}

export function addCareerDays(dateStr: string, days: number): string {
  const parts = parseCareerDateParts(dateStr)
  if (!parts) {
    throw new Error(`Invalid career date: "${dateStr}"`)
  }
  const date = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + days))
  return date.toISOString().slice(0, 10)
}

export function addCareerMonths(dateStr: string, months: number): string {
  const parts = parseCareerDateParts(dateStr)
  if (!parts) {
    throw new Error(`Invalid career date: "${dateStr}"`)
  }
  const totalMonths = parts.year * 12 + (parts.month - 1) + months
  const targetYear = Math.floor(totalMonths / 12)
  const targetMonthIndex = ((totalMonths % 12) + 12) % 12
  const maxDayInMonth = new Date(Date.UTC(targetYear, targetMonthIndex + 1, 0)).getUTCDate()
  const clampedDay = Math.min(parts.day, maxDayInMonth)
  return new Date(Date.UTC(targetYear, targetMonthIndex, clampedDay)).toISOString().slice(0, 10)
}

export function daysBetweenCareerDates(startDate: string, endDate: string): number {
  const start = parseCareerDateParts(startDate)
  const end = parseCareerDateParts(endDate)
  if (!start || !end) {
    throw new Error(`Invalid career date range: "${startDate}" -> "${endDate}"`)
  }
  const msPerDay = 86_400_000
  const startMs = Date.UTC(start.year, start.month - 1, start.day)
  const endMs = Date.UTC(end.year, end.month - 1, end.day)
  return Math.round((endMs - startMs) / msPerDay)
}

/**
 * Deterministic 32-bit FNV-1a hash for seeding SeededRandom from stable IDs/dates.
 */
export function hashSeed(input: string): number {
  let hash = 0x811c9dc5
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return hash >>> 0
}

/**
 * Generates a deterministic creditor patience deadline 90-365 days after the first missed due date.
 */
export function generatePatienceDeadline(obligationId: string, firstOverdueDate: string): string {
  const baseKey = toCareerDateKey(firstOverdueDate)
  const rng = new SeededRandom(hashSeed(`${obligationId}:patience:${baseKey}`))
  const days = rng.nextInt(90, 365)
  return addCareerDays(baseKey, days)
}

/**
 * Generates 2-5 deterministic out-of-court notice dates strictly before the patience deadline.
 */
export function generateNoticeSchedule(
  obligationId: string,
  firstOverdueDate: string,
  patienceDeadline: string,
  renegotiationCount = 0,
): TransferNotice[] {
  const startKey = toCareerDateKey(firstOverdueDate)
  const endKey = toCareerDateKey(patienceDeadline)
  const totalSpan = Math.max(6, daysBetweenCareerDates(startKey, endKey))
  const rng = new SeededRandom(
    hashSeed(`${obligationId}:notices:${startKey}:${renegotiationCount}`),
  )
  const count = rng.nextInt(2, 5)
  const availableDays = totalSpan - 1
  const notices: TransferNotice[] = []

  for (let i = 0; i < count; i++) {
    const bucketStart = Math.max(1, Math.floor((availableDays * i) / count) + 1)
    const bucketEnd = Math.max(
      bucketStart,
      Math.min(availableDays, Math.floor((availableDays * (i + 1)) / count)),
    )
    const dayOffset = rng.nextInt(bucketStart, bucketEnd)
    notices.push({
      id: `${obligationId}_notice_${renegotiationCount}_${i + 1}`,
      scheduledDate: addCareerDays(startKey, dayOffset),
      index: i + 1,
    })
  }

  return notices
}

/**
 * Generates a deterministic ruling date 30-90 days after a case is filed.
 */
export function generateRulingDate(obligationId: string, filedAt: string): string {
  const filedKey = toCareerDateKey(filedAt)
  const rng = new SeededRandom(hashSeed(`${obligationId}:ruling:${filedKey}`))
  const days = rng.nextInt(30, 90)
  return addCareerDays(filedKey, days)
}
