import type {
  Club,
  FinanceEntry,
  Match,
  Player,
  PositionCode,
  Sponsorship,
  TransferObligation,
} from '@eleven/shared-types'
import {
  calculateWeeklyFinances,
  getInstallmentTotalDue,
  homeMatchesPerWeek,
  sustainableWeeklyWages,
  toCareerDateKey,
  matchdayCosts,
} from '@eleven/simulation-engine'
import { financeCategoryCode } from './gameText'

const WEEK_MS = 7 * 24 * 60 * 60 * 1000

/** A line of the club's books; `amount` is negative for expenses. */
export type LedgerEntry = FinanceEntry & { id: string }

export interface MonthTotals {
  month: string // YYYY-MM
  income: number
  expense: number
}

export interface CategoryAmount {
  category: string
  amount: number
}

export interface BalancePoint {
  date: string
  balance: number
}

export type SquadSector = 'goalkeeper' | 'defense' | 'midfield' | 'attack'

/** Interest on transfers grows the debt; the money only leaves with the installment. */
export function movesCash(entry: FinanceEntry): boolean {
  return financeCategoryCode(entry.category) !== 'transfer_interest'
}

export function monthOf(entry: FinanceEntry): string {
  return entry.date.slice(0, 7)
}

export function monthlyTotals(entries: LedgerEntry[]): MonthTotals[] {
  const months = new Map<string, MonthTotals>()
  for (const entry of entries.filter(movesCash)) {
    const month = monthOf(entry)
    const totals = months.get(month) ?? { month, income: 0, expense: 0 }
    if (entry.amount >= 0) totals.income += entry.amount
    else totals.expense -= entry.amount
    months.set(month, totals)
  }
  return [...months.values()].sort((a, b) => a.month.localeCompare(b.month))
}

/** Net amount of each category, from the biggest income to the biggest expense. */
export function categoryTotals(entries: LedgerEntry[]): CategoryAmount[] {
  const totals = new Map<string, number>()
  for (const entry of entries.filter(movesCash)) {
    const category = financeCategoryCode(entry.category)
    totals.set(category, (totals.get(category) ?? 0) + entry.amount)
  }
  return [...totals]
    .map(([category, amount]) => ({ category, amount }))
    .sort((a, b) => b.amount - a.amount)
}

/**
 * The game keeps a limited number of incomes and of expenses. Past the limit the oldest
 * dates have only one of the two sides, so they are left out.
 */
export function completeEntries(entries: LedgerEntry[], limit: number): LedgerEntry[] {
  const sides = [
    entries.filter((entry) => entry.amount >= 0),
    entries.filter((entry) => entry.amount < 0),
  ]
  const cutoffs = sides
    .filter((side) => side.length >= limit)
    .map((side) => side.reduce((min, entry) => (entry.date < min ? entry.date : min), '9999'))
  return entries.filter((entry) => cutoffs.every((cutoff) => entry.date > cutoff))
}

/** Balance after each date, walking back from today's. */
export function balanceHistory(entries: LedgerEntry[], balance: number): BalancePoint[] {
  const byDate = new Map<string, number>()
  for (const entry of entries.filter(movesCash)) {
    const date = toCareerDateKey(entry.date)
    byDate.set(date, (byDate.get(date) ?? 0) + entry.amount)
  }
  const dates = [...byDate.keys()].sort()
  if (dates.length === 0) return []
  const points: BalancePoint[] = []
  let current = balance
  for (const date of dates.reverse()) {
    points.push({ date, balance: current })
    current -= byDate.get(date)!
  }
  // The first week closed on the first date, so it opened seven days before
  const opening = new Date(Date.parse(dates.at(-1)!) - WEEK_MS).toISOString()
  points.push({ date: toCareerDateKey(opening), balance: current })
  return points.reverse()
}

export function isSponsorActive(sponsor: Sponsorship, date: string): boolean {
  return Date.parse(sponsor.contractUntil) >= Date.parse(date)
}

export function ticketsPerHomeMatch(club: Club): number {
  return calculateWeeklyFinances(club, [], { homeMatch: true }).breakdown.ticketRevenue
}

export interface FinanceProjection {
  /** Average week until the end of the season. */
  lines: CategoryAmount[]
  weeklyNet: number
  weeklyWages: number
  wageLimit: number
  weeksLeft: number
  installmentsToPay: number
  installmentsToReceive: number
  finalBalance: number
}

/** What the season still brings if nothing changes: same squad, sponsors and stadium. */
export function projectFinances(input: {
  club: Club
  /** Everyone on the payroll, the players lent to other clubs included. */
  players: Player[]
  matches: Match[]
  obligations: TransferObligation[]
  staffWages?: number
  date: string
}): FinanceProjection {
  const { players, matches, date, staffWages = 0 } = input
  const homeMatches = homeMatchesPerWeek(input.club.id, matches, date)
  const { club } = input
  const { breakdown } = calculateWeeklyFinances(club, players, { date, staffWages })
  const lines = [
    { category: 'broadcast', amount: breakdown.broadcastRevenue },
    { category: 'operating', amount: breakdown.operatingRevenue },
    { category: 'tickets', amount: ticketsPerHomeMatch(club) * homeMatches },
    { category: 'sponsorship', amount: breakdown.sponsorshipRevenue },
    { category: 'rent', amount: breakdown.rentReceived - breakdown.rentPaid },
    { category: 'wages', amount: -breakdown.wages },
    { category: 'staff', amount: -breakdown.staffWages },
    {
      category: 'maintenance',
      amount: -breakdown.maintenance - matchdayCosts(club) * homeMatches,
    },
    { category: 'administration', amount: -breakdown.administration },
    { category: 'debt', amount: -breakdown.debtPayment },
    { category: 'interest', amount: -breakdown.debtInterest },
  ].filter((line) => Math.round(line.amount) !== 0)
  const weeklyNet = lines.reduce((sum, line) => sum + line.amount, 0)

  const lastMatch = matches
    .filter((match) => match.status === 'scheduled')
    .reduce((latest, match) => Math.max(latest, Date.parse(match.date)), 0)
  const weeksLeft = lastMatch ? Math.floor((lastMatch - Date.parse(date)) / WEEK_MS) + 1 : 0
  const seasonEnd = Date.parse(date) + weeksLeft * WEEK_MS
  const dueUntilEnd = (obligations: TransferObligation[]) =>
    obligations
      .flatMap((obligation) => obligation.installments)
      .filter((item) => item.status === 'scheduled' && Date.parse(item.dueDate) <= seasonEnd)
      .reduce((sum, item) => sum + getInstallmentTotalDue(item), 0)
  const installmentsToPay = dueUntilEnd(
    input.obligations.filter((obligation) => obligation.debtorClubId === club.id),
  )
  const installmentsToReceive = dueUntilEnd(
    input.obligations.filter((obligation) => obligation.creditorClubId === club.id),
  )

  return {
    lines,
    weeklyNet,
    weeklyWages: breakdown.wages,
    wageLimit: sustainableWeeklyWages(club, homeMatches, date, staffWages),
    weeksLeft,
    installmentsToPay,
    installmentsToReceive,
    finalBalance:
      club.finances.balance + weeklyNet * weeksLeft - installmentsToPay + installmentsToReceive,
  }
}

const SECTOR_POSITIONS: Record<SquadSector, PositionCode[]> = {
  goalkeeper: ['GK'],
  defense: ['CB', 'LB', 'RB', 'LWB', 'RWB'],
  midfield: ['CDM', 'CM', 'CAM', 'LM', 'RM'],
  attack: ['ST', 'CF', 'LW', 'RW'],
}
export const SQUAD_SECTORS = Object.keys(SECTOR_POSITIONS) as SquadSector[]

export function squadSector(position: PositionCode): SquadSector {
  return SQUAD_SECTORS.find((sector) => SECTOR_POSITIONS[sector].includes(position)) ?? 'midfield'
}

/** Round values that cover the range, zero included when the range crosses it. */
export function axisTicks(min: number, max: number, steps = 4): number[] {
  const range = max - min || Math.abs(max) || 1
  const magnitude = 10 ** Math.floor(Math.log10(range / steps))
  const step = [1, 2, 5, 10].map((n) => n * magnitude).find((n) => range / n <= steps)!
  const first = Math.floor(min / step)
  const last = Math.max(first + 1, Math.ceil(max / step))
  return Array.from({ length: last - first + 1 }, (_, index) => (first + index) * step)
}
