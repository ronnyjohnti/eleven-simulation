import { describe, expect, it } from 'vitest'
import type { Club, Player, PositionCode } from '@eleven/shared-types'
import {
  ageAcademy,
  getRetirementChance,
  pickRetirements,
  renewSquad,
} from '../src/season/squadRenewal'

function createPlayer(overrides: Partial<Player> = {}): Player {
  return {
    id: 'player-1',
    name: 'Test Player',
    age: 18,
    gender: 'male',
    nationality: 'BR',
    dominantFoot: 'right',
    positions: [{ code: 'CM', familiarity: 100 }],
    attributes: {
      finishing: 50,
      passing: 50,
      defending: 50,
      speed: 50,
      physical: 50,
      technique: 50,
      reflexes: 50,
    },
    hidden: { consistency: 10, bigGamePerformance: 10, potential: 70 },
    morale: 70,
    fitness: 91,
    contractUntil: '2027-01-01',
    salary: 1000,
    value: 1000000,
    clubId: 'club-1',
    history: [],
    ...overrides,
  }
}

const club = {
  id: 'club-1',
  countryCode: 'ITA',
  reputation: 85,
  youthAcademy: { level: 9 },
} as Club

const matches = (rating: number | null) => ({
  recentMatches: Array<number | null>(10).fill(rating),
})
const inPosition = (code: PositionCode) => ({ positions: [{ code, familiarity: 100 }] })
const squadOf = (size: number, overrides: Partial<Player> = {}) =>
  Array.from({ length: size }, (_, index) =>
    createPlayer({ id: `p${index}`, ...(index < 3 ? inPosition('GK') : {}), ...overrides }),
  )
const isKeeper = (player: Player) => player.positions[0]!.code === 'GK'

describe('retirement', () => {
  it('gets likelier with age, later for goalkeepers', () => {
    const chanceAt = (age: number, overrides: Partial<Player> = {}) =>
      getRetirementChance(createPlayer({ age, ...overrides }))
    expect(chanceAt(32)).toBe(0)
    expect(chanceAt(34)).toBeLessThan(chanceAt(37))
    expect(chanceAt(41)).toBe(1)
    expect(chanceAt(38, inPosition('GK'))).toBe(chanceAt(35))
  })

  it('waits for who still matters and comes sooner for who does not play', () => {
    const chance = (overrides: Partial<Player>) =>
      getRetirementChance(createPlayer({ age: 36, ...overrides }))
    expect(chance(matches(6.6))).toBeLessThan(chance({}))
    expect(chance(matches(null))).toBeGreaterThan(chance({}))
    expect(chance({ clubId: null })).toBeGreaterThan(chance({}))
  })

  it('never leaves a club without a squad or goalkeepers', () => {
    const squad = squadOf(20, { age: 41 }).map((player) =>
      isKeeper(player) ? { ...player, age: 45 } : player,
    )
    const retiring = pickRetirements(squad, 'save', 2027)
    const left = squad.filter((player) => !retiring.has(player.id))
    expect(left).toHaveLength(18)
    expect(left.filter(isKeeper).length).toBeGreaterThanOrEqual(2)
    expect(pickRetirements(squad, 'save', 2027)).toEqual(retiring)
  })
})

describe('new players of the clubs of the computer', () => {
  it('replaces who retired in the same position, with names of the country', () => {
    const retired = [createPlayer({ id: 'old', age: 38, ...inPosition('GK') })]
    const { newcomers, leavers } = renewSquad(club, squadOf(28), retired, 'save', 2027)
    expect(newcomers).toHaveLength(2)
    expect(leavers).toEqual([])
    expect(isKeeper(newcomers[0]!)).toBe(true)
    for (const player of newcomers) {
      expect(player).toMatchObject({ clubId: club.id, nationality: 'ITA' })
      expect(player.age).toBeLessThanOrEqual(17)
    }
  })

  it('brings more to a small squad, and shrinks a huge one without touching who plays', () => {
    expect(renewSquad(club, squadOf(18), [], 'save', 2027).newcomers).toHaveLength(4)

    const huge = squadOf(80, { age: 24 }).map((player, index) =>
      index % 2 ? { ...player, ...matches(6) } : player,
    )
    const { newcomers, leavers } = renewSquad(club, huge, [], 'save', 2027)
    expect(leavers.length).toBeGreaterThan(newcomers.length)
    expect(leavers.every((player) => !player.recentMatches)).toBe(true)
  })
})

describe('academy of the managed club', () => {
  it('makes the youngsters a year older and better, until they are too old', () => {
    const youth = [16, 19].map((age) => createPlayer({ id: `youth-${age}`, age }))
    const { staying, leaving } = ageAcademy(youth, club, 'save', 2027)
    expect(staying.map((player) => player.age)).toEqual([17])
    expect(staying[0]!.attributes.passing).toBeGreaterThan(50)
    expect(leaving.map((player) => player.id)).toEqual(['youth-19'])
  })
})
