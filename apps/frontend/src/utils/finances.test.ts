import { describe, expect, it } from 'vitest'
import type { Club, Match, Player } from '@eleven/shared-types'
import { calculateWeeklyFinances } from '@eleven/simulation-engine'
import {
  axisTicks,
  balanceHistory,
  categoryTotals,
  completeEntries,
  monthlyTotals,
  projectFinances,
  type LedgerEntry,
} from './finances'
import { formatCurrencyBRL } from './formatters'

const entry = (date: string, category: string, amount: number): LedgerEntry => ({
  id: `${date}_${category}`,
  date,
  category,
  amount,
})

const ENTRIES = [
  entry('2025-01-08', 'operating', 100),
  entry('2025-01-08', 'wages', -80),
  entry('2025-02-05', 'Ingressos', 50),
  entry('2025-02-05', 'wages', -80),
  entry('2025-02-05', 'transfer_interest', -10),
]

describe('club finances', () => {
  it('adds up months and categories, leaving out interest not paid yet', () => {
    expect(monthlyTotals(ENTRIES)).toEqual([
      { month: '2025-01', income: 100, expense: 80 },
      { month: '2025-02', income: 50, expense: 80 },
    ])
    expect(categoryTotals(ENTRIES)).toEqual([
      { category: 'operating', amount: 100 },
      { category: 'tickets', amount: 50 },
      { category: 'wages', amount: -160 },
    ])
  })

  it('rebuilds the balance of each date from the current one', () => {
    expect(balanceHistory(ENTRIES, 990)).toEqual([
      { date: '2025-01-01', balance: 1000 },
      { date: '2025-01-08', balance: 1020 },
      { date: '2025-02-05', balance: 990 },
    ])
    expect(balanceHistory([], 990)).toEqual([])
  })

  it('leaves out dates that lost one of their sides', () => {
    expect(completeEntries(ENTRIES, 100)).toHaveLength(5)
    expect(completeEntries(ENTRIES, 2).map((item) => item.date)).toEqual(Array(3).fill('2025-02-05'))
  })

  it('projects the same average week the engine applies', () => {
    const club = {
      id: 'a',
      stadium: { name: 'A', capacity: 10_000 },
      finances: {
        balance: 1_000_000,
        operatingRevenue: 50_000,
        sponsors: [{ type: 'kit', value: 52_000, contractUntil: '2025-12-31', sponsorName: 'X' }],
        debts: [],
      },
    } as unknown as Club
    const players = [{ salary: 40_000 }] as Player[]
    const match = (day: string, homeClubId: string) =>
      ({ homeClubId, date: `2025-01-${day}`, status: 'scheduled' }) as Match
    const projection = projectFinances({
      club,
      players,
      matches: [match('01', 'a'), match('08', 'b')],
      obligations: [],
      date: '2025-01-01',
    })
    const weeks = [true, false].map((homeMatch) =>
      calculateWeeklyFinances(club, players, { date: '2025-01-08', homeMatch }),
    )
    expect(projection.weeksLeft).toBe(2)
    expect(projection.finalBalance).toBeCloseTo(
      1_000_000 + weeks.reduce((sum, week) => sum + week.netChange, 0),
    )
  })

  it('formats negative amounts and picks round axis values', () => {
    expect(formatCurrencyBRL(-1_500_000)).toBe('-R$ 1.5M')
    expect(formatCurrencyBRL(-0.2)).toBe('R$ 0')
    expect(axisTicks(0, 950)).toEqual([0, 500, 1000])
    expect(axisTicks(9_100_000, 9_900_000)).toEqual([
      9_000_000, 9_200_000, 9_400_000, 9_600_000, 9_800_000, 10_000_000,
    ])
  })
})
