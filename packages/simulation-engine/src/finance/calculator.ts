import type { Club, Match, Player } from '@eleven/shared-types'
import { getTrainingCenterLevel } from '../training/development'
import { weeklyAmortization, weeklyInterest } from './debts'

export interface FinanceResult {
  weeklyWages: number
  weeklyRevenue: number
  weeklyExpenses: number
  netChange: number
  balance: number
  breakdown: {
    wages: number
    staffWages: number
    ticketRevenue: number
    sponsorshipRevenue: number
    broadcastRevenue: number
    operatingRevenue: number
    administration: number
    maintenance: number
    debtPayment: number
    debtInterest: number
  }
}

export interface WeeklyFinanceOptions {
  date?: string
  homeMatch?: boolean
  staffWages?: number
}

const DEFAULT_TICKET_PRICE = 20
const MIN_OCCUPANCY = 0.35
/** Security, staff and energy of a match, as a part of its tickets. */
const MATCHDAY_COST_SHARE = 0.25
const SEAT_UPKEEP_PER_YEAR = 60
const ACADEMY_UPKEEP_PER_YEAR = 10_000
const TRAINING_CENTER_UPKEEP_PER_YEAR = 12_000
const WEEKS = 52

/** Bigger clubs fill more of the stadium. */
const occupancy = (club: Club) => Math.min(1, MIN_OCCUPANCY + club.reputation / 200)

export function homeMatchRevenue(club: Club): number {
  const price = club.stadium.ticketPrice ?? DEFAULT_TICKET_PRICE
  return Math.round(club.stadium.capacity * occupancy(club) * price)
}

/** Careers from before the maintenance costs began without them in their income. */
const hasMaintenance = (club: Club) => club.finances.broadcastIncome !== undefined

export function matchdayCosts(club: Club): number {
  return hasMaintenance(club) ? homeMatchRevenue(club) * MATCHDAY_COST_SHARE : 0
}

/** Weekly cost of keeping the stadium, the academy and the training center. */
export function facilityUpkeep(club: Club): {
  stadium: number
  academy: number
  trainingCenter: number
} {
  if (!hasMaintenance(club)) return { stadium: 0, academy: 0, trainingCenter: 0 }
  return {
    stadium: (club.stadium.capacity * SEAT_UPKEEP_PER_YEAR) / WEEKS,
    academy: (club.youthAcademy.level ** 2 * ACADEMY_UPKEEP_PER_YEAR) / WEEKS,
    trainingCenter: (getTrainingCenterLevel(club) ** 2 * TRAINING_CENTER_UPKEEP_PER_YEAR) / WEEKS,
  }
}

/** Average home matches per week left in the calendar, which varies a lot with league size. */
export function homeMatchesPerWeek(clubId: string, matches: Match[], currentDate: string): number {
  const start = Date.parse(currentDate)
  const scheduled = matches.filter((match) => match.status === 'scheduled')
  const end = scheduled.reduce((latest, match) => Math.max(latest, Date.parse(match.date)), start)
  const weeks = Math.floor((end - start) / (7 * 24 * 60 * 60 * 1000)) + 1
  const homeMatches = scheduled.filter((match) => match.homeClubId === clubId).length
  return homeMatches / weeks
}

/** Largest weekly wage bill of players that the club's expected income covers. */
export function sustainableWeeklyWages(
  club: Club,
  expectedHomeMatchesPerWeek: number,
  date: string,
  staffWages = 0,
): number {
  const { netChange: incomeBeforeWages } = calculateWeeklyFinances(club, [], { date, staffWages })
  const income =
    incomeBeforeWages +
    (club.finances.broadcastBonus ?? 0) +
    (homeMatchRevenue(club) - matchdayCosts(club)) * expectedHomeMatchesPerWeek
  return Math.max(0, Math.round(income))
}

export function calculateWeeklyFinances(
  club: Club,
  players: Player[],
  options: WeeklyFinanceOptions = {},
): FinanceResult {
  const dateKey = options.date ?? new Date().toISOString()
  const date = Date.parse(dateKey)
  const weeklyWages = players.reduce((sum, player) => sum + player.salary, 0)
  const sponsorWeekly = club.finances.sponsors
    .filter((sponsor) => Date.parse(sponsor.contractUntil) >= date)
    .reduce((sum, sponsor) => sum + sponsor.value / 52, 0)
  const ticketRevenue = options.homeMatch ? homeMatchRevenue(club) : 0
  const broadcastRevenue = club.finances.broadcastIncome ?? 0
  const fixed = club.finances.operatingRevenue ?? 0
  const operatingRevenue = Math.max(0, fixed)
  const administration = Math.max(0, -fixed)
  const upkeep = facilityUpkeep(club)
  const maintenance =
    upkeep.stadium +
    upkeep.academy +
    upkeep.trainingCenter +
    (options.homeMatch ? matchdayCosts(club) : 0)
  const { debts } = club.finances
  const debtInterest = debts.reduce((sum, debt) => sum + weeklyInterest(debt), 0)
  // The debts of older careers were never paid week by week
  const debtPayment = hasMaintenance(club)
    ? debts.reduce((sum, debt) => sum + weeklyAmortization(debt, dateKey), 0)
    : 0
  const weeklyRevenue = sponsorWeekly + ticketRevenue + broadcastRevenue + operatingRevenue
  const staffWages = options.staffWages ?? 0
  const weeklyExpenses =
    weeklyWages + staffWages + administration + maintenance + debtPayment + debtInterest
  const netChange = weeklyRevenue - weeklyExpenses
  const balance = club.finances.balance + netChange
  return {
    weeklyWages,
    weeklyRevenue,
    weeklyExpenses,
    netChange,
    balance,
    breakdown: {
      wages: weeklyWages,
      staffWages,
      ticketRevenue,
      sponsorshipRevenue: sponsorWeekly,
      broadcastRevenue,
      operatingRevenue,
      administration,
      maintenance,
      debtPayment,
      debtInterest,
    },
  }
}
