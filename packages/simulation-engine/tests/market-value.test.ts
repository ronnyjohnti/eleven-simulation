import { describe, expect, it } from 'vitest'
import type { Club, Player, PositionCode, TransferOffer } from '@eleven/shared-types'
import { calculateMatchRating } from '../src/match/form'
import { generateAIOffers } from '../src/transfer/ai-market'
import { evaluateContractRenewal } from '../src/transfer/contracts'
import {
  buyerAcceptsCounter,
  evaluateTransferOffer,
  forecastFeeResponse,
} from '../src/transfer/negotiation'
import { calculateMarketValue, withMarketValue } from '../src/transfer/valuation'

function makePlayer(level: number, overrides: Partial<Player> = {}, code: PositionCode = 'CM'): Player {
  return {
    id: 'p1',
    name: 'Player',
    age: 26,
    gender: 'male',
    nationality: 'BR',
    dominantFoot: 'right',
    positions: [{ code, familiarity: 100 }],
    attributes: {
      finishing: level,
      passing: level,
      defending: level,
      speed: level,
      physical: level,
      technique: level,
      reflexes: 20,
    },
    hidden: { consistency: 60, bigGamePerformance: 60, potential: level },
    morale: 70,
    fitness: 90,
    contractUntil: '2028-12-31',
    salary: 10_000,
    value: 1_000_000,
    clubId: 'seller',
    history: [],
    ...overrides,
  }
}

function makeClub(id: string, type: Club['aiProfile']['type'], funds = 10_000_000): Club {
  return {
    id,
    name: id,
    shortName: id,
    gender: 'male',
    reputation: 70,
    finances: {
      balance: funds,
      weeklyWage: 0,
      transferBudget: funds,
      revenues: [],
      expenses: [],
      sponsors: [],
      debts: [],
    },
    stadium: { name: id, capacity: 30_000 },
    tactics: { formation: '4-3-3', style: 'balanced', instructions: [], lineup: [], substitutes: [] },
    aiProfile: { type, spendingAggression: 50, youthFocus: 50, tacticalPreference: 'balanced' },
    staffIds: [],
    playerIds: [],
    youthAcademy: { level: 8 },
  }
}

const offerOf = (fee: number): TransferOffer => ({
  id: 'o1',
  playerId: 'p1',
  fromClubId: 'buyer',
  toClubId: 'seller',
  type: 'permanent',
  fee,
  salary: 12_000,
  contractYears: 3,
  status: 'pending',
  date: '2026-01-10',
})

describe('market value', () => {
  it('grows faster than the ability', () => {
    const [reserve, starter, star] = [50, 60, 70].map((level) =>
      calculateMarketValue(makePlayer(level)),
    ) as [number, number, number]
    expect(starter / reserve).toBeGreaterThan(2)
    expect(star - starter).toBeGreaterThan(starter - reserve)
  })

  it('counts what matters in the position', () => {
    const attributes = { ...makePlayer(40).attributes, reflexes: 75 }
    const keeper = calculateMarketValue(makePlayer(40, { attributes }, 'GK'))
    expect(keeper).toBeGreaterThan(3 * calculateMarketValue(makePlayer(40, { attributes }, 'ST')))
  })

  it('falls after the prime and ignores the potential of who no longer develops', () => {
    const valueAt = (age: number, potential = 60) =>
      calculateMarketValue(
        makePlayer(60, { age, hidden: { consistency: 60, bigGamePerformance: 60, potential } }),
      )
    expect(valueAt(28)).toBe(valueAt(24))
    expect(valueAt(32)).toBeLessThan(valueAt(28))
    expect(valueAt(36)).toBeLessThan(valueAt(32))
    expect(valueAt(36, 95)).toBe(valueAt(36))
    expect(valueAt(18, 90)).toBeGreaterThan(1.5 * valueAt(18))
  })

  it('pays more for goals than for avoiding them', () => {
    const valueIn = (code: PositionCode) => calculateMarketValue(makePlayer(60, {}, code))
    expect(valueIn('ST')).toBeGreaterThan(1.2 * valueIn('CM'))
    expect(valueIn('CM')).toBeGreaterThan(valueIn('CB'))
  })

  it('follows how often and how well he plays in the recent matches', () => {
    const valueWith = (recentMatches: (number | null)[]) =>
      calculateMarketValue(makePlayer(60, { recentMatches }))
    const always = (rating: number | null, matches = 10) => Array(matches).fill(rating)
    const neutral = valueWith([])
    expect(valueWith(always(7))).toBeGreaterThan(1.3 * neutral)
    expect(valueWith(always(6.05))).toBeGreaterThan(neutral)
    expect(valueWith(always(5))).toBeLessThan(0.9 * neutral)
    expect(valueWith(always(null))).toBe(0.75 * neutral)
    // One bench appearance does not hurt as much as ten
    expect(valueWith([null])).toBeGreaterThan(0.95 * neutral)
  })

  it('rates a defender by the goals conceded', () => {
    const quiet = { goals: 0, yellowCards: 0, redCards: 0 }
    const rate = (code: PositionCode, conceded: number) =>
      calculateMatchRating(makePlayer(60, {}, code), quiet, { scored: 4, conceded })
    expect(rate('CB', 0)).toBeGreaterThan(rate('CB', 1))
    expect(rate('CB', 1)).toBeGreaterThan(rate('CB', 3))
    expect(rate('ST', 0)).toBe(rate('ST', 3))
  })

  it('does not depend on fitness or morale, and keeps the object when nothing changed', () => {
    const player = withMarketValue(makePlayer(60))
    expect(withMarketValue(player)).toBe(player)
    expect(calculateMarketValue({ ...player, fitness: 20, morale: 10 })).toBe(player.value)
  })
})

describe('negotiation by the market value', () => {
  it('asks for a price that depends on the kind of club, over the value on the screen', () => {
    const player = makePlayer(60, { value: 2_000_000 })
    const answers = (type: Club['aiProfile']['type']) =>
      [1_000_000, 1_700_000, 2_600_000].map((fee) =>
        forecastFeeResponse(fee, player, makeClub('seller', type)),
      )
    expect(answers('seller')).toEqual(['rejected', 'accepted', 'accepted'])
    expect(answers('buyer')).toEqual(['rejected', 'rejected', 'accepted'])
    expect(answers('developer')).toEqual(['rejected', 'rejected', 'countered'])

    const response = evaluateTransferOffer(
      offerOf(2_600_000),
      player,
      makeClub('seller', 'developer'),
      makeClub('buyer', 'buyer'),
    )
    expect(response.counterOffer?.fee).toBe(2_800_000)
  })

  it('limits what a buyer pays by the value and by its funds', () => {
    const player = makePlayer(60, { value: 2_000_000 })
    const accepts = (fee: number, funds: number) =>
      buyerAcceptsCounter(makeClub('buyer', 'buyer', funds), [], offerOf(fee), player)
    expect(accepts(3_200_000, 10_000_000)).toBe(true)
    expect(accepts(3_300_000, 10_000_000)).toBe(false)
    expect(accepts(3_200_000, 3_000_000)).toBe(false)
  })

  it('makes no bargain offer for a star the buyers cannot pay', () => {
    const star = makePlayer(75, { id: 'star', value: 12_000_000 })
    const starter = makePlayer(60, { id: 'starter', value: 2_000_000 })
    const clubs = [makeClub('seller', 'seller'), makeClub('buyer', 'buyer', 3_000_000)]
    for (let seed = 1; seed <= 20; seed++) {
      const offers = generateAIOffers(clubs, [star, starter], seed, '2026-01-10', 'seller')
      expect(offers.map((offer) => offer.playerId)).toEqual(['starter'])
      expect(offers[0]!.fee).toBeGreaterThanOrEqual(1_800_000)
    }
  })

  it('does not multiply the salary a star asks for when renewing', () => {
    const star = makePlayer(75, { value: 12_000_000, salary: 20_000 })
    const result = evaluateContractRenewal(star, makeClub('seller', 'seller'), 20_000, '2029-01-31', '2026-01-10')
    expect(result).toMatchObject({ accepted: false, requestedSalary: 30_000 })
  })
})
