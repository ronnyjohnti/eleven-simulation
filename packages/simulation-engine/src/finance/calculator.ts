import type { Club, Match, Player } from '@eleven/shared-types'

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
    operatingRevenue: number
    debtInterest: number
  }
}

export interface WeeklyFinanceOptions {
  date?: string
  homeMatch?: boolean
  staffWages?: number
}

const STADIUM_OCCUPANCY = 0.6
const TICKET_PRICE = 20
const OPERATING_MARGIN = 1.05

function homeMatchRevenue(club: Club): number {
  return Math.round(club.stadium.capacity * STADIUM_OCCUPANCY * TICKET_PRICE)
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

/**
 * Sets the club's fixed weekly income when it does not have one yet. The amount is sized
 * from the current wage bill so any database starts sustainable, and then stays fixed:
 * later signings, sales and sponsorships really change the club's result.
 */
export function withOperatingRevenue(
  club: Club,
  players: Player[],
  expectedHomeMatchesPerWeek: number,
): Club {
  if (club.finances.operatingRevenue !== undefined) return club
  const wages = players.reduce((sum, player) => sum + player.salary, 0)
  const operatingRevenue = Math.max(
    0,
    Math.round(wages * OPERATING_MARGIN - homeMatchRevenue(club) * expectedHomeMatchesPerWeek),
  )
  return { ...club, finances: { ...club.finances, operatingRevenue } }
}

/** Largest weekly wage bill of players that the club's expected income covers. */
export function sustainableWeeklyWages(
  club: Club,
  expectedHomeMatchesPerWeek: number,
  date: string,
  staffWages = 0,
): number {
  const { netChange: incomeBeforeWages } = calculateWeeklyFinances(club, [], { date, staffWages })
  const income = incomeBeforeWages + homeMatchRevenue(club) * expectedHomeMatchesPerWeek
  return Math.max(0, Math.round(income))
}

export function calculateWeeklyFinances(
  club: Club,
  players: Player[],
  options: WeeklyFinanceOptions = {},
): FinanceResult {
  const date = options.date ? Date.parse(options.date) : Date.now()
  const weeklyWages = players.reduce((sum, player) => sum + player.salary, 0)
  const sponsorWeekly = club.finances.sponsors
    .filter((sponsor) => Date.parse(sponsor.contractUntil) >= date)
    .reduce((sum, sponsor) => sum + sponsor.value / 52, 0)
  const ticketRevenue = options.homeMatch ? homeMatchRevenue(club) : 0
  const operatingRevenue = club.finances.operatingRevenue ?? 0
  const debtInterest = club.finances.debts.reduce(
    (sum, debt) => sum + (Math.max(0, debt.amount) * Math.max(0, debt.interestRate)) / 5200,
    0,
  )
  const weeklyRevenue = sponsorWeekly + ticketRevenue + operatingRevenue
  const staffWages = options.staffWages ?? 0
  const weeklyExpenses = weeklyWages + staffWages + debtInterest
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
      operatingRevenue,
      debtInterest,
    },
  }
}
