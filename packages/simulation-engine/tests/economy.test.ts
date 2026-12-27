import { describe, expect, it } from 'vitest'
import type { Club, Competition, LeagueBroadcast, Player, Standing } from '@eleven/shared-types'
import {
  calculateWeeklyFinances,
  economyContext,
  generateBroadcastOffers,
  loanLimit,
  payDebt,
  signBroadcastDeal,
  startEconomy,
  takeLoan,
  withWeeklyDeals,
} from '../src'
import { broadcastPrizes, weeklyBroadcastIncome } from '../src/finance/broadcast'
import { amortizeDebts } from '../src/finance/debts'
import { withOwnerSupport } from '../src/finance/economy'

const DATE = '2026-01-04'

function club(id: string, reputation: number): Club {
  return {
    id,
    name: id,
    shortName: id,
    gender: 'male',
    reputation,
    finances: {
      balance: 5_000_000,
      weeklyWage: 0,
      transferBudget: 1_000_000,
      revenues: [],
      expenses: [],
      sponsors: [],
      debts: [],
    },
    stadium: { name: id, capacity: 20_000 },
    tactics: { formation: '4-3-3', style: 'balanced', instructions: [], lineup: [], substitutes: [] },
    aiProfile: { type: 'neutral', spendingAggression: 50, youthFocus: 50, tacticalPreference: 'balanced' },
    staffIds: [],
    playerIds: [],
    youthAcademy: { level: 5 },
  }
}

const clubs = [club('big', 90), club('middle', 75), club('small', 60)]
const squad = [{ salary: 200_000 } as Player]

const league = (broadcast?: LeagueBroadcast): Competition => ({
  id: 'league',
  name: 'League',
  type: 'league',
  gender: 'male',
  seasonId: '2026',
  clubIds: clubs.map(({ id }) => id),
  rounds: [],
  rules: {
    teamCount: 3,
    foreignPlayerLimit: null,
    transferWindows: [],
    promotionSpots: 0,
    relegationSpots: 0,
    pointsForWin: 3,
    currency: 'BRL',
    exchangeRate: 5,
    ...(broadcast ? { broadcast } : {}),
  },
})
const shared: LeagueBroadcast = {
  model: 'league', total: 156_000_000, equal: 50, position: 25, audience: 25,
}
const contextOf = (competition: Competition, managedClubId = 'big') =>
  economyContext({ saveId: 's', managedClubId, date: DATE }, [competition], clubs)
const table = clubs.map(({ id }) => ({ clubId: id })) as Standing[]

describe('broadcast', () => {
  it('shares the money of the league in euros, by equal parts, audience and position', () => {
    const competition = league(shared)
    const started = clubs.map((item) => startEconomy(item, squad, 0.5, contextOf(competition)))
    const weekly = started.map((item) => item.finances.broadcastIncome!)
    // € 31.2M a year: three quarters of it every week
    expect(weekly.reduce((sum, value) => sum + value, 0) * 52).toBeCloseTo(23_400_000, 0)
    expect(weekly[0]).toBeGreaterThan(weekly[1]!)

    const byId = new Map(started.map((item) => [item.id, item]))
    const prizes = broadcastPrizes(competition, table, byId, DATE)
    expect(prizes.map(({ amount }) => amount)).toEqual([4_160_000, 2_600_000, 1_040_000])
    expect(prizes[0]?.category).toBe('broadcast')
    // Clubs of careers from before the deals receive nothing
    expect(broadcastPrizes(competition, table, new Map(clubs.map((c) => [c.id, c])), DATE)).toEqual([])
  })

  it('lets each club sign its own deal, that ends with the contract or with the league', () => {
    const competition = league({ ...shared, model: 'individual' })
    const context = contextOf(competition)
    const offers = generateBroadcastOffers(clubs[0]!, competition, clubs, DATE, 's')
    expect(offers).toHaveLength(3)
    expect(generateBroadcastOffers(clubs[0]!, competition, clubs, DATE, 's')).toEqual(offers)

    const signed = signBroadcastDeal(clubs[0]!, offers[1]!)
    expect(weeklyBroadcastIncome(signed, competition, clubs, DATE)).toBeCloseTo(
      (offers[1]!.yearlyValue * 0.9) / 52,
    )
    expect(weeklyBroadcastIncome(signed, competition, clubs, '2029-01-05')).toBe(0)
    expect(weeklyBroadcastIncome(signed, { ...competition, id: 'other' }, clubs, DATE)).toBe(0)

    // The computer signs again by itself; the manager has to choose
    const without = (item: Club) => {
      const finances = { ...startEconomy(item, squad, 0.5, context).finances }
      delete finances.broadcast
      return withWeeklyDeals({ ...item, finances }, context)
    }
    expect(without(clubs[1]!).finances.broadcast).toBeDefined()
    expect(without(clubs[0]!).finances.broadcast).toBeUndefined()
    expect(without(clubs[0]!).finances.broadcastIncome).toBe(0)
  })
})

describe('economy of a club', () => {
  it('starts sustainable, with or without television, and keeps what it already had', () => {
    for (const competition of [league(), league(shared), league({ ...shared, total: 9e9 })]) {
      const context = contextOf(competition, 'none')
      const started = startEconomy(clubs[1]!, squad, 0, context)
      const { netChange, breakdown } = calculateWeeklyFinances(started, squad, { date: DATE })
      const position = competition.rules.broadcast ? (competition.rules.broadcast.total / 5 / 4 / 3) / 52 : 0
      expect((netChange + position) / breakdown.wages).toBeCloseTo(0.04, 1)
      expect(breakdown.maintenance).toBeGreaterThan(0)
      expect(startEconomy(started, [], 0, context)).toBe(started)
    }
  })

  it('charges the excess of income as administration', () => {
    const rich = startEconomy(clubs[0]!, squad, 0, contextOf(league({ ...shared, total: 9e9 })))
    const { breakdown } = calculateWeeklyFinances(rich, squad, { date: DATE })
    expect(breakdown.operatingRevenue).toBe(0)
    expect(breakdown.administration).toBeGreaterThan(0)
  })

  it('turns the overdraft of a computer club into a debt at the end of the season', () => {
    const started = startEconomy(clubs[1]!, squad, 0, contextOf(league()))
    const broke = { ...started, finances: { ...started.finances, balance: -3_000_000 } }
    const saved = withOwnerSupport(broke, DATE)
    expect(saved.finances).toMatchObject({ balance: 0, debts: [{ amount: 3_000_000 }] })
    expect(saved.finances.operatingRevenue).toBeUndefined()
    expect(withOwnerSupport(started, DATE)).toBe(started)
  })
})

describe('debts', () => {
  it('are paid week by week until nothing is left on the last day', () => {
    let debts = [{ amount: 520_000, interestRate: 10, dueDate: '2027-01-03', creditorName: 'Bank' }]
    let date = new Date(DATE)
    for (let week = 0; week < 52; week++) {
      debts = amortizeDebts(debts, date.toISOString())
      date = new Date(date.getTime() + 7 * 86_400_000)
      if (week === 0) expect(debts[0]?.amount).toBe(510_000)
    }
    expect(debts).toEqual([])
  })

  it('come from loans up to the credit of the club, and can be paid early', () => {
    const weeklyIncome = 100_000
    expect(loanLimit(clubs[0]!, weeklyIncome)).toBe(1_300_000)
    const indebted = takeLoan(clubs[0]!, 1_000_000, 24, weeklyIncome, DATE)
    expect(indebted.finances).toMatchObject({
      balance: 6_000_000,
      debts: [{ amount: 1_000_000, dueDate: '2028-01-04' }],
    })
    expect(loanLimit(indebted, weeklyIncome)).toBe(300_000)
    expect(() => takeLoan(indebted, 400_000, 12, weeklyIncome, DATE)).toThrow()

    const part = payDebt(indebted, 0, 500_000, DATE)
    expect(part.finances.debts[0]?.amount).toBe(500_000)
    const paid = payDebt(part, 0, 9_000_000, DATE)
    expect(paid.finances).toMatchObject({ balance: 5_000_000, debts: [] })
    expect(() => payDebt(paid, 0, 1, DATE)).toThrow()
  })
})
