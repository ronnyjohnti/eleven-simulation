import { describe, it, expect } from 'vitest'
import type { Club } from '@eleven/shared-types'
import {
  evaluateBoardConfidence,
  generateSponsorOffers,
  getStadiumUpgradeQuote,
  getYouthAcademyUpgradeCost,
  signSponsorDeal,
  upgradeStadium,
  withFairSponsorValues,
  upgradeYouthAcademy,
} from '../src/finance/clubManagement'
import { generateManagerJobOffers } from '../src/season/careerOffers'

function makeClub(overrides: Partial<Club> = {}): Club {
  return {
    id: 'c1',
    name: 'Clube Teste',
    shortName: 'CLT',
    countryCode: 'BRA',
    gender: 'male',
    reputation: 78,
    finances: {
      balance: 10_000_000,
      weeklyWage: 80_000,
      transferBudget: 5_000_000,
      revenues: [],
      expenses: [],
      sponsors: [],
      debts: [],
    },
    stadium: { name: 'Arena Teste', capacity: 25_000 },
    tactics: {
      formation: '4-3-3',
      style: 'balanced',
      instructions: [],
      lineup: [],
      substitutes: [],
    },
    aiProfile: {
      type: 'developer',
      spendingAggression: 0.5,
      youthFocus: 0.6,
      tacticalPreference: 'balanced',
    },
    staffIds: [],
    playerIds: [],
    youthAcademy: { level: 5 },
    ...overrides,
  }
}

describe('clubManagement', () => {
  it('upgrades stadium capacity and records positive expense', () => {
    const club = makeClub()
    const quote = getStadiumUpgradeQuote(club, 5000)
    expect(quote.cost).toBe(7_500_000)
    expect(quote.newCapacity).toBe(30_000)

    const updated = upgradeStadium(club, 5000, '2026-03-01')
    expect(updated.stadium.capacity).toBe(30_000)
    expect(updated.finances.balance).toBe(2_500_000)
    expect(updated.finances.expenses).toHaveLength(1)
    expect(updated.finances.expenses[0]?.amount).toBe(7_500_000)
  })

  it('upgrades youth academy level up to 20 and rejects insufficient balance', () => {
    const club = makeClub()
    const cost = getYouthAcademyUpgradeCost(club)
    expect(cost).toBe(1_500_000)

    const updated = upgradeYouthAcademy(club, '2026-03-01')
    expect(updated.youthAcademy.level).toBe(6)
    expect(updated.finances.balance).toBe(8_500_000)

    const poorClub = makeClub({ finances: { ...club.finances, balance: 100_000 } })
    expect(() => upgradeYouthAcademy(poorClub, '2026-03-01')).toThrow()
  })

  it('generates sponsor offers and signs deals with upfront bonus', () => {
    const club = makeClub()
    const offers = generateSponsorOffers(club, '2026-03-01', 12345)
    expect(offers).toHaveLength(3)

    const masterOffer = offers[0]!
    const updated = signSponsorDeal(club, masterOffer, '2026-03-01')
    expect(updated.finances.sponsors).toHaveLength(1)
    expect(updated.finances.balance).toBe(club.finances.balance + Math.round(masterOffer.value * 0.1))
    expect(updated.finances.revenues).toHaveLength(1)
  })

  it('pays sponsors by the size of the club and corrects the old tiny deals', () => {
    const master = (reputation: number) =>
      generateSponsorOffers(makeClub({ reputation }), '2026-03-01', 1)[0]!
    expect(master(90).value).toBeGreaterThan(25_000_000)
    expect(master(60).value).toBeLessThan(master(90).value / 3)

    const club = makeClub({ reputation: 90 })
    const withDeal = (value: number) => ({
      ...club,
      finances: { ...club.finances, sponsors: [{ ...master(90), value }] },
    })
    const fixed = withFairSponsorValues(withDeal(500_000)).finances.sponsors[0]!
    expect(fixed.value).toBeGreaterThan(25_000_000)
    const fair = withDeal(master(90).value)
    expect(withFairSponsorValues(fair)).toBe(fair)
  })

  it('evaluates board confidence according to club reputation and table position', () => {
    const bigClub = makeClub({ reputation: 88 })
    const topReport = evaluateBoardConfidence(bigClub, 2, 20)
    expect(topReport.status).toBe('secure')
    expect(topReport.targetMaxPosition).toBe(4)

    const bottomReport = evaluateBoardConfidence(bigClub, 16, 20)
    expect(bottomReport.status).toBe('critical')
    expect(bottomReport.confidence).toBeLessThan(40)
  })
})

describe('generateManagerJobOffers', () => {
  it('generates up to 3 compatible job offers excluding current club', () => {
    const clubs = [
      makeClub({ id: 'c1', name: 'Atual', reputation: 75 }),
      makeClub({ id: 'c2', name: 'Alvo A', reputation: 78 }),
      makeClub({ id: 'c3', name: 'Alvo B', reputation: 70 }),
      makeClub({ id: 'c4', name: 'Alvo C', reputation: 82 }),
      makeClub({ id: 'c5', name: 'Muito Fraco', reputation: 20 }),
    ]

    const offers = generateManagerJobOffers({
      currentClub: clubs[0],
      managerReputation: 78,
      clubs,
      seed: 42,
      count: 3,
      kind: 'any',
    })
    expect(offers).toHaveLength(3)
    expect(offers.every((o) => o.clubId !== 'c1' && o.clubId !== 'c5')).toBe(true)
  })
})
