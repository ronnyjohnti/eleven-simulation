import {
  MAX_CONTRACT_MONTHS,
  MIN_CONTRACT_MONTHS,
  toCareerDateKey,
} from '@eleven/simulation-engine'

const monthNumber = (iso: string) => {
  const [year = 0, month = 1] = toCareerDateKey(iso).split('-').map(Number)
  return year * 12 + month - 1
}

/** Last day of a month, counted from the year zero. */
const lastDayOf = (month: number): string =>
  new Date(Date.UTC(Math.floor(month / 12), (month % 12) + 1, 0)).toISOString().slice(0, 10)

/** The last day of the month that is so many months after the date. */
export const endOfMonthAfter = (date: string, months: number): string =>
  lastDayOf(monthNumber(date) + months)

export const monthsBetween = (from: string, until: string): number =>
  monthNumber(until) - monthNumber(from)

/** Every month in which a contract that begins on the date may end, as its last day. */
export const contractEnds = (start: string): string[] =>
  Array.from({ length: MAX_CONTRACT_MONTHS - MIN_CONTRACT_MONTHS + 1 }, (_, index) =>
    endOfMonthAfter(start, MIN_CONTRACT_MONTHS + index),
  )
