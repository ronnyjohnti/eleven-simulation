import type { Club, Match, Player } from '@eleven/shared-types'
import { getTrainingCenterLevel } from '../training/development'
import { seatUpkeep } from './venues'
import { weeklyAmortization, weeklyInterest } from './debts'
import { wagePaidBy } from '../transfer/loans'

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
    rentPaid: number
    rentReceived: number
    debtPayment: number
    debtInterest: number
  }
}

export interface WeeklyFinanceOptions {
  date?: string
  homeMatch?: boolean
  /** The home match is a friendly, with cheaper tickets and an emptier stadium. */
  isFriendly?: boolean
  staffWages?: number
}

const DEFAULT_TICKET_PRICE = 20
const MIN_OCCUPANCY = 0.35
/** Security, staff and energy of a match, as a part of its tickets. */
const MATCHDAY_COST_SHARE = 0.25
const ACADEMY_UPKEEP_PER_YEAR = 10_000
const TRAINING_CENTER_UPKEEP_PER_YEAR = 12_000
const WEEKS = 52

/** Bigger clubs fill more of the stadium. */
const occupancy = (club: Club) => Math.min(1, MIN_OCCUPANCY + club.reputation / 200)

/** Fans that a club can bring to a match, however big the stadium is. */
const FANS_OF_THE_BIGGEST = 90_000
const fanBase = (club: Club) => FANS_OF_THE_BIGGEST * (club.reputation / 90) ** 1.5

export function homeAttendance(club: Club): number {
  return Math.round(Math.min(club.stadium.capacity * occupancy(club), fanBase(club)))
}

export function homeMatchRevenue(club: Club): number {
  return homeAttendance(club) * (club.stadium.ticketPrice ?? DEFAULT_TICKET_PRICE)
}

/** Careers from before the maintenance costs began without them in their income. */
const hasMaintenance = (club: Club) => club.finances.broadcastIncome !== undefined

/** What a friendly brings, and costs, compared with an official match. */
const FRIENDLY_GATE_SHARE = 0.35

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
    stadium: (club.venueBooks?.upkeep ?? seatUpkeep(club.stadium.capacity)) / WEEKS,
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

/** Home matches per week of an average year. */
const USUAL_HOME_MATCHES = 25 / WEEKS
/** The last matches of a season say little about a whole year. */
const MIN_MATCHES_FOR_AVERAGE = 10

/**
 * What an average week leaves to the club if nothing changes. The players are the ones on its
 * payroll, the lent ones included.
 */
export function averageWeekResult(input: {
  club: Club
  players: Player[]
  matches: Match[]
  date: string
  staffWages?: number
}): number {
  const { club, players, date, staffWages = 0 } = input
  const { netChange } = calculateWeeklyFinances(club, players, { date, staffWages })
  const homeMatches = expectedHomeMatches(club.id, input.matches, date)
  return netChange + (homeMatchRevenue(club) - matchdayCosts(club)) * homeMatches
}

/** Home matches per week in the calendar of the club, or in a usual year when it is almost over. */
export function expectedHomeMatches(clubId: string, matches: Match[], date: string): number {
  const own = matches.filter(
    ({ status, homeClubId, awayClubId }) =>
      status === 'scheduled' && (homeClubId === clubId || awayClubId === clubId),
  )
  return own.length < MIN_MATCHES_FOR_AVERAGE
    ? USUAL_HOME_MATCHES
    : homeMatchesPerWeek(clubId, own, date)
}

export function calculateWeeklyFinances(
  club: Club,
  players: Player[],
  options: WeeklyFinanceOptions = {},
): FinanceResult {
  const dateKey = options.date ?? new Date().toISOString()
  const date = Date.parse(dateKey)
  const weeklyWages = players.reduce((sum, player) => sum + wagePaidBy(player, club.id), 0)
  const sponsorWeekly = club.finances.sponsors
    .filter((sponsor) => Date.parse(sponsor.contractUntil) >= date)
    .reduce((sum, sponsor) => sum + sponsor.value / 52, 0)
  const gate = !options.homeMatch ? 0 : options.isFriendly ? FRIENDLY_GATE_SHARE : 1
  const ticketRevenue = homeMatchRevenue(club) * gate
  const broadcastRevenue = club.finances.broadcastIncome ?? 0
  const fixed = club.finances.operatingRevenue ?? 0
  const operatingRevenue = Math.max(0, fixed)
  const administration = Math.max(0, -fixed)
  const upkeep = facilityUpkeep(club)
  const maintenance =
    upkeep.stadium +
    upkeep.academy +
    upkeep.trainingCenter +
    matchdayCosts(club) * gate
  const rentPaid = hasMaintenance(club) ? (club.venueBooks?.rentPaid ?? 0) / WEEKS : 0
  const rentReceived = hasMaintenance(club) ? (club.venueBooks?.rentReceived ?? 0) / WEEKS : 0
  const { debts } = club.finances
  const debtInterest = debts.reduce((sum, debt) => sum + weeklyInterest(debt), 0)
  // The debts of older careers were never paid week by week
  const debtPayment = hasMaintenance(club)
    ? debts.reduce((sum, debt) => sum + weeklyAmortization(debt, dateKey), 0)
    : 0
  const weeklyRevenue =
    sponsorWeekly + ticketRevenue + broadcastRevenue + operatingRevenue + rentReceived
  const staffWages = options.staffWages ?? 0
  const weeklyExpenses =
    weeklyWages + staffWages + administration + maintenance + rentPaid + debtPayment + debtInterest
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
      rentPaid,
      rentReceived,
      debtPayment,
      debtInterest,
    },
  }
}
