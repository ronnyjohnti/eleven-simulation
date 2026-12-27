import { describe, expect, it } from 'vitest'
import type { Club, Player } from '@eleven/shared-types'
import { generateAIOffers, generateListedPlayerOffers } from '../src/transfer/ai-market'

function createClub(id: string): Club {
  return {
    id,
    name: id,
    shortName: id,
    gender: 'male',
    reputation: 80,
    finances: {
      balance: 8_000_000,
      weeklyWage: 0,
      transferBudget: 1_900_000,
      revenues: [],
      expenses: [],
      sponsors: [],
      debts: [],
    },
    stadium: { name: `${id} Stadium`, capacity: 30_000 },
    tactics: {
      formation: '4-3-3',
      style: 'balanced',
      instructions: [],
      lineup: [],
      substitutes: [],
    },
    aiProfile: {
      type: 'buyer',
      spendingAggression: 50,
      youthFocus: 50,
      tacticalPreference: 'balanced',
    },
    staffIds: [],
    playerIds: ['player-1'],
    youthAcademy: { level: 8 },
  }
}

const player: Player = {
  id: 'player-1',
  name: 'Test Player',
  age: 24,
  gender: 'male',
  nationality: 'BR',
  dominantFoot: 'right',
  positions: [{ code: 'ST', familiarity: 100 }],
  attributes: {
    finishing: 70,
    passing: 65,
    defending: 30,
    speed: 70,
    physical: 65,
    technique: 70,
    reflexes: 20,
  },
  hidden: { consistency: 60, bigGamePerformance: 60, potential: 70 },
  morale: 70,
  fitness: 90,
  contractUntil: '2028-12-31',
  salary: 10_000,
  value: 2_000_000,
  clubId: 'managed-club',
  history: [],
}

describe('generateAIOffers', () => {
  it('creates a deterministic affordable offer for a managed club player', () => {
    const managedClub = createClub('managed-club')
    const buyer = createClub('ai-buyer')
    const date = '2025-01-08T00:00:00.000Z'

    const first = generateAIOffers([managedClub, buyer], [player], 42, date, managedClub.id)
    const second = generateAIOffers([managedClub, buyer], [player], 42, date, managedClub.id)

    expect(first).toHaveLength(1)
    expect(first).toEqual(second)
    expect(first[0]).toMatchObject({
      playerId: player.id,
      fromClubId: buyer.id,
      toClubId: managedClub.id,
      date,
      status: 'pending',
    })
    expect(first[0]?.fee).toBeLessThanOrEqual(buyer.finances.transferBudget)
  })
})

describe('generateListedPlayerOffers', () => {
  const clubs = ['managed-club', 'ai-one', 'ai-two'].map(createClub)
  const offersFor = (listed: Player, market = clubs) =>
    Array.from({ length: 40 }, (_, seed) =>
      generateListedPlayerOffers({
        clubs: market,
        players: [listed],
        obligations: [],
        seed,
        date: '2025-01-08T00:00:00.000Z',
      }),
    ).flat()

  it('only brings offers for players on the market', () => {
    expect(offersFor(player)).toEqual([])
  })

  it('brings offers most weeks, close to the market value', () => {
    const offers = offersFor({ ...player, listedFor: ['transfer'] })
    expect(offers.length).toBeGreaterThan(12)
    for (const offer of offers) {
      expect(offer).toMatchObject({ type: 'permanent', toClubId: 'managed-club' })
      expect(offer.fromClubId).not.toBe('managed-club')
      expect(offer.fee / player.value).toBeGreaterThanOrEqual(0.75)
      expect(offer.fee / player.value).toBeLessThanOrEqual(1.1)
    }
  })

  it('brings loans for a player listed for loan', () => {
    const offers = offersFor({ ...player, listedFor: ['loan'] })
    expect(offers.length).toBeGreaterThan(12)
    expect(offers.every(({ type, loan }) => type === 'loan' && loan!.salaryShare >= 0.5)).toBe(true)
  })

  it('brings no purchase when nobody can pay', () => {
    const poor = clubs.map((club) => ({
      ...club,
      finances: { ...club.finances, balance: 0, transferBudget: 0 },
    }))
    expect(offersFor({ ...player, listedFor: ['transfer'] }, poor)).toEqual([])
  })
})
