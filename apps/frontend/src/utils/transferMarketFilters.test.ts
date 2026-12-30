import { describe, expect, it } from 'vitest'
import type { Player } from '@eleven/shared-types'
import { calculatePlayerOverall } from './playerPositions'
import { createDefaultMarketFilters, filterMarketPlayers } from './transferMarketFilters'

function makePlayer(overrides: Partial<Player> & { id: string; name: string }): Player {
  return {
    age: 24,
    gender: 'male',
    nationality: 'BRA',
    dominantFoot: 'right',
    clubId: 'club_a',
    positions: [{ code: 'ST', familiarity: 95 }],
    attributes: {
      finishing: 75,
      passing: 70,
      defending: 40,
      speed: 80,
      physical: 75,
      technique: 74,
      reflexes: 20,
    },
    hidden: {
      potential: 80,
      consistency: 75,
      bigGamePerformance: 70,
    },
    morale: 75,
    fitness: 90,
    contractUntil: '2028-12-31',
    salary: 25_000,
    value: 1_500_000,
    history: [],
    ...overrides,
  }
}

describe('transfer market filters & OVR calculation', () => {
  it('computes position-aware OVR for goalkeepers and outfielders', () => {
    const gk = makePlayer({
      id: 'gk',
      name: 'Goleiro',
      positions: [{ code: 'GK', familiarity: 100 }],
      attributes: {
        finishing: 10,
        passing: 60,
        defending: 50,
        speed: 45,
        physical: 70,
        technique: 60,
        reflexes: 85,
      },
    })
    // Mostly the reflexes, with a little of his strength and of his feet
    expect(calculatePlayerOverall(gk)).toBe(80)
  })

  it('combines name, position, club, age, OVR, and value filters and resets cleanly', () => {
    const p1 = makePlayer({
      id: 'p1',
      name: 'Gabriel Silva',
      age: 21,
      clubId: 'club_a',
      value: 2_000_000,
      positions: [{ code: 'ST', familiarity: 95 }],
    })
    const p2 = makePlayer({
      id: 'p2',
      name: 'Gabriel Costa',
      age: 29,
      clubId: 'club_b',
      value: 800_000,
      positions: [{ code: 'CM', familiarity: 90 }],
    })
    const p3 = makePlayer({
      id: 'p3',
      name: 'Lucas Moura',
      age: 22,
      clubId: 'club_a',
      value: 5_000_000,
      positions: [{ code: 'ST', familiarity: 95 }],
      attributes: {
        finishing: 90,
        passing: 85,
        defending: 50,
        speed: 90,
        physical: 85,
        technique: 88,
        reflexes: 20,
      },
    })
    const all = [p1, p2, p3]

    const combined = filterMarketPlayers(all, {
      query: 'gabriel',
      position: 'ST',
      clubId: 'club_a',
      minAge: 18,
      maxAge: 24,
      minOvr: 65,
      maxOvr: 75,
      minValue: 1_000_000,
      minWage: null,
      maxWage: null,
      country: 'BR',
      endingContract: false,
      maxValue: 3_000_000,
    })
    expect(combined.map((p) => p.id)).toEqual(['p1'])

    const cleared = filterMarketPlayers(all, createDefaultMarketFilters())
    expect(cleared.map((p) => p.id)).toEqual(['p1', 'p2', 'p3'])
  })

  it('filters by the wage of a month and by the value', () => {
    const priced = [
      makePlayer({ id: 'cheap', name: 'Cheap', salary: 10_000, value: 1_000_000 }),
      makePlayer({ id: 'star', name: 'Star', salary: 100_000, value: 50_000_000 }),
    ]
    const found = (changes: object) =>
      filterMarketPlayers(priced, { ...createDefaultMarketFilters(), ...changes }).map(({ id }) => id)
    expect(found({ maxWage: 40_000 })).toEqual(['cheap'])
    expect(found({ minWage: 40_001 })).toEqual(['star'])
    expect(found({ minValue: 2_000_000, maxValue: 50_000_000 })).toEqual(['star'])
  })

  it('finds players by nationality, however it is written, and by the end of the contract', () => {
    const players = [
      makePlayer({ id: 'br', name: 'A', nationality: 'BRA' }),
      makePlayer({ id: 'br2', name: 'B', nationality: 'br', contractUntil: '2026-12-31' }),
      makePlayer({ id: 'ar', name: 'C', nationality: 'ARG', contractUntil: '2026-12-31' }),
    ]
    const find = (chosen: object, date = '2026-08-01') =>
      filterMarketPlayers(players, { ...createDefaultMarketFilters(), ...chosen }, date).map(
        ({ id }) => id,
      )
    expect(find({ country: 'BRA' })).toEqual(['br', 'br2'])
    expect(find({ endingContract: true })).toEqual(['br2', 'ar'])
    expect(find({ endingContract: true }, '2026-05-01')).toEqual([])
    expect(find({ country: 'ARG', endingContract: true })).toEqual(['ar'])
  })
})
