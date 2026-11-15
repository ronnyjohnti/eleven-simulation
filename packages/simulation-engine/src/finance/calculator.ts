import type { Club, Player } from '@eleven/shared-types'

export interface FinanceResult {
  weeklyWages: number
  weeklyRevenue: number
  weeklyExpenses: number
  netChange: number
  balance: number
  breakdown: {
    wages: number
    ticketRevenue: number
    sponsorshipRevenue: number
    debtInterest: number
  }
}

export interface WeeklyFinanceOptions {
  date?: string
  homeMatch?: boolean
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
  const ticketRevenue = options.homeMatch ? Math.round(club.stadium.capacity * 0.6 * 20) : 0
  const debtInterest = club.finances.debts.reduce(
    (sum, debt) => sum + (Math.max(0, debt.amount) * Math.max(0, debt.interestRate)) / 5200,
    0,
  )
  const weeklyRevenue = sponsorWeekly + ticketRevenue
  const weeklyExpenses = weeklyWages + debtInterest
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
      ticketRevenue,
      sponsorshipRevenue: sponsorWeekly,
      debtInterest,
    },
  }
}
