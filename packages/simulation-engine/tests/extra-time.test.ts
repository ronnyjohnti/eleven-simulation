import { describe, expect, it } from 'vitest'
import type { Club, Competition, Match, Player, PositionCode } from '@eleven/shared-types'
import {
  createLiveMatch,
  createMatchReport,
  createMatchSession,
  extraTimeFrom,
  simulateMatch,
  withShootout,
} from '../src'
import type { TeamMatchInput } from '../src/match/simulator'

const POSITIONS: PositionCode[] = ['GK', 'CB', 'CB', 'LB', 'RB', 'CM', 'CM', 'LM', 'RM', 'CF', 'ST']

const player = (id: string, clubId: string, code: PositionCode) =>
  ({
    id,
    name: id,
    clubId,
    age: 25,
    positions: [{ code, familiarity: 100 }],
    attributes: {
      finishing: 60, passing: 60, defending: 60, speed: 60, physical: 60, technique: 60, reflexes: 60,
    },
    hidden: { consistency: 60, bigGamePerformance: 60, potential: 70 },
    morale: 70,
    fitness: 100,
    history: [],
  }) as unknown as Player

function team(clubId: string): TeamMatchInput {
  const lineup = POSITIONS.map((position, index) => ({ playerId: `${clubId}-${index}`, position }))
  const substitutes = Array.from({ length: 7 }, (_, index) => `${clubId}-sub-${index}`)
  return {
    clubId,
    tactics: { formation: '4-4-2', style: 'balanced', instructions: [], lineup, substitutes },
    players: [
      ...lineup.map(({ playerId, position }) => player(playerId, clubId, position)),
      ...substitutes.map((id) => player(id, clubId, 'CM')),
    ],
  }
}
const LEVEL = { home: 0, away: 0 }
const play = (seed: number, before?: { home: number; away: number }) =>
  simulateMatch(team('a'), team('b'), seed, false, before)
const seeds = Array.from({ length: 60 }, (_, index) => index + 1)

const cup = (phase: object) =>
  ({ id: 'cup', type: 'cup', clubIds: [], rules: { cupPhases: [{ weeks: [0], ...phase }] } }) as unknown as Competition
const tie = (changes: Partial<Match> = {}): Match => ({
  id: 'm',
  competitionId: 'cup',
  round: 1,
  homeClubId: 'a',
  awayClubId: 'b',
  date: '2027-01-01T00:00:00.000Z',
  status: 'scheduled',
  seed: 3,
  ...changes,
})

describe('extra time', () => {
  it('is played only when the tie is level after 90 minutes', () => {
    let played = 0
    for (const seed of seeds) {
      const usual = play(seed).result
      const { result, events } = play(seed, LEVEL)
      if (usual.homeGoals !== usual.awayGoals) {
        expect(result).toEqual(usual)
        continue
      }
      played += 1
      expect(result.extraTime).toBe(true)
      expect(result.homeGoals).toBeGreaterThanOrEqual(usual.homeGoals)
      expect(events.every(({ minute }) => minute <= 120)).toBe(true)
    }
    expect(played).toBeGreaterThan(3)
  })

  it('counts the goals of the first leg', () => {
    for (const seed of seeds) {
      const { homeGoals, awayGoals } = play(seed).result
      const { result } = play(seed, { home: 1, away: 0 })
      expect(Boolean(result.extraTime)).toBe(homeGoals + 1 === awayGoals)
    }
  })

  it('goes on from a saved minute of it', () => {
    const [home, away] = [team('a'), team('b')]
    const match = {
      ...tie(),
      status: 'live' as const,
      extraTimeFrom: LEVEL,
      tactics: { home: home.tactics, away: away.tactics },
      homePlayers: home.players,
      awayPlayers: away.players,
    } as Match
    const at100 = (seed: number) => {
      const session = createMatchSession(match, seed)
      while (!session.finished && session.minute < 100) session.advanceMinute()
      return session
    }
    const seed = seeds.find((item) => at100(item).isExtraTime)!
    const whole = at100(seed)
    const resumed = createMatchSession(match, seed, JSON.parse(JSON.stringify(whole.snapshot())))
    expect(resumed.isExtraTime).toBe(true)
    while (!whole.finished) whole.advanceMinute()
    while (!resumed.finished) resumed.advanceMinute()
    expect(resumed.minute).toBe(120)
    expect(resumed.score).toEqual(whole.score)
  })

  it('is an option of each knockout phase, and only of the match that decides the tie', () => {
    const withIt = cup({ extraTime: true })
    expect(extraTimeFrom(tie(), withIt)).toEqual(LEVEL)
    expect(extraTimeFrom(tie(), cup({}))).toBeUndefined()
    expect(extraTimeFrom(tie({ leg: 1 }), withIt)).toBeUndefined()
    const firstLeg = tie({ leg: 1, homeClubId: 'b', awayClubId: 'a', result: { homeGoals: 2, awayGoals: 1 } })
    expect(extraTimeFrom(tie({ leg: 2 }), withIt, firstLeg)).toEqual({ home: 1, away: 2 })
  })

  it('leaves the penalties for the ties still level', () => {
    const result = { homeGoals: 1, awayGoals: 1, extraTime: true as const }
    const played = tie({ status: 'simulated', result, tactics: { home: team('a').tactics, away: team('b').tactics } })
    expect(withShootout(played).result).toMatchObject({ extraTime: true, penalties: {} })
    const won = { ...played, result: { ...result, homeGoals: 2 } }
    expect(withShootout(won).result?.penalties).toBeUndefined()
  })

  it('reaches the live match and the minutes of the report', () => {
    const squads = [...team('a').players, ...team('b').players]
    const live = createLiveMatch(tie(), squads, 'a', undefined, {
      clubs: ['a', 'b'].map((id) => ({
        id,
        reputation: 60,
        aiProfile: { tacticalPreference: '' },
        tactics: { formation: '4-4-2', style: 'balanced' },
      })) as unknown as Club[],
      competition: cup({ extraTime: true }),
    })
    expect(live.extraTimeFrom).toEqual(LEVEL)
    const seed = seeds.find((item) => play(item, LEVEL).result.extraTime)!
    const simulated = play(seed, LEVEL)
    const longest = Math.max(...simulated.playerPerformances.map(({ minutesPlayed }) => minutesPlayed))
    expect(longest).toBe(120)
    expect(createMatchReport({ ...tie(), status: 'simulated', ...simulated })).toBeDefined()
  })
})
