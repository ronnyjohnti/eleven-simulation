import { describe, expect, it } from 'vitest'
import type { Club, Player } from '@eleven/shared-types'
import {
  evaluateFreeAgentOffer,
  getFreeAgentDemand,
  isFreeAgent,
  signFreeAgents,
} from '../src/transfer/freeAgents'
import { pickRetirements } from '../src/season/squadRenewal'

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

const makeClub = (id: string, reputation: number, balance = 100_000_000) =>
  ({ id, reputation, playerIds: [], finances: { balance } }) as unknown as Club
const FREED = '2027-01-05T00:00:00.000Z'
const free = (overrides: Partial<Player> = {}) =>
  createPlayer({ id: 'free', clubId: null, freeSince: FREED, ...overrides })

describe('terms of a player without a club', () => {
  it('asks less the longer he waits, and less from a big club', () => {
    const demand = (reputation: number, date: string) =>
      getFreeAgentDemand(free(), makeClub('c', reputation), date)
    expect(demand(70, '2027-05-05')).toBeLessThan(demand(70, FREED))
    expect(demand(90, FREED)).toBeLessThan(demand(70, FREED))
    expect(demand(70, '2029-01-01')).toBeGreaterThan(demand(70, FREED) * 0.65)
  })

  it('signs for what he asks and refuses much less', () => {
    const club = makeClub('c', 70)
    const demand = getFreeAgentDemand(free(), club, FREED)
    expect(evaluateFreeAgentOffer(free(), club, demand, '2030-01-31', FREED)).toMatchObject({
      accepted: true,
      newContractUntil: '2030-01-31',
    })
    expect(evaluateFreeAgentOffer(free(), club, demand / 2, '2030-01-31', FREED).accepted).toBe(false)
  })

  it('does not include who retired', () => {
    expect(isFreeAgent(free())).toBe(true)
    expect(isFreeAgent(free({ retired: true }))).toBe(false)
  })
})

describe('clubs of the computer signing players without a club', () => {
  const squad = (clubId: string, size: number) =>
    Array.from({ length: size }, (_, index) => createPlayer({ id: `${clubId}-${index}`, clubId }))
  const star = free({
    attributes: Object.fromEntries(
      Object.keys(createPlayer().attributes).map((key) => [key, 90]),
    ) as unknown as Player['attributes'],
  })
  /** Every week until the end of the year. */
  function firstSigning(clubs: Club[], players: Player[]) {
    for (let week = 1; week <= 48; week++) {
      const date = new Date(Date.UTC(2027, 0, 5 + week * 7)).toISOString()
      const input = { saveId: 'save', managedClubId: 'mine', date, clubs, players }
      const result = signFreeAgents(input)
      if (result.players.length > 0) return { week, ...result }
    }
    return null
  }

  it('sends a star to the biggest club that can pay, even with a full squad', () => {
    const clubs = [makeClub('mine', 99), makeClub('poor', 95, 0), makeClub('small', 60), makeClub('big', 90)]
    const players = [star, ...clubs.flatMap((club) => squad(club.id, 40))]
    const signing = firstSigning(clubs, players)!
    expect(signing.week).toBeGreaterThanOrEqual(2)
    expect(signing.players[0]).toMatchObject({ id: 'free', clubId: 'big' })
    expect(signing.players[0]).not.toHaveProperty('freeSince')
    expect(signing.clubs[0]!.playerIds).toContain('free')
    expect(signing.records[0]).toMatchObject({ fromClubId: '', toClubId: 'big', fee: 0 })
  })

  it('leaves who is not better than anyone, who then stops after a whole year', () => {
    const clubs = [makeClub('big', 90)]
    const players = [free(), ...squad('big', 40)]
    expect(firstSigning(clubs, players)).toBeNull()
    expect(pickRetirements(players, 'save', 2028).has('free')).toBe(true)
    const recent = [free({ freeSince: '2027-06-01T00:00:00.000Z' })]
    expect(pickRetirements(recent, 'save', 2028).size).toBe(0)
  })
})
