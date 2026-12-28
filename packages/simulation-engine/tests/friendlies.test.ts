import { describe, expect, it } from 'vitest'
import type { Club, Match, Player } from '@eleven/shared-types'
import {
  applyMatchConsequences,
  calculateWeeklyFinances,
  createFriendly,
  freeWeeks,
  friendlyOpponents,
  isFriendly,
} from '../src'

const TODAY = '2027-01-01T00:00:00.000Z'
const club = (id: string, reputation: number) =>
  ({
    id,
    name: id,
    reputation,
    stadium: { capacity: 30_000 },
    finances: { balance: 0, weeklyWage: 0, transferBudget: 0, revenues: [], expenses: [], sponsors: [], debts: [] },
  }) as unknown as Club
const official = (homeClubId: string, awayClubId: string, date: string) =>
  ({ id: `${homeClubId}-${date}`, competitionId: 'l', homeClubId, awayClubId, date, status: 'scheduled' }) as Match

describe('friendlies', () => {
  const matches = [official('a', 'b', '2027-01-10T00:00:00.000Z')]

  it('fit the weeks in which nobody plays', () => {
    const weeks = freeWeeks(matches, 'a', TODAY)
    expect(weeks[0]).toBe(TODAY)
    expect(weeks).not.toContain('2027-01-08T00:00:00.000Z')
    expect(weeks).toContain('2027-01-15T00:00:00.000Z')

    const clubs = [club('a', 60), club('b', 60), club('c', 75), club('d', 90)]
    const names = (week: string) =>
      friendlyOpponents(clubs[0]!, clubs, matches, week).map(({ id }) => id)
    // The biggest one does not come, and the other one is busy in the second week
    expect(names(TODAY)).toEqual(['b', 'c'])
    expect(names('2027-01-08T00:00:00.000Z')).toEqual(['c'])
  })

  it('take the week they were arranged for', () => {
    const friendly = createFriendly({ homeClubId: 'a', awayClubId: 'c', week: TODAY, seasonId: '2027' })
    expect(isFriendly(friendly)).toBe(true)
    expect(freeWeeks([friendly], 'c', TODAY)).not.toContain(TODAY)
  })

  it('tire the players, without records or suspensions', () => {
    const friendly = createFriendly({ homeClubId: 'a', awayClubId: 'c', week: TODAY, seasonId: '2027' })
    const player = {
      id: 'p',
      clubId: 'a',
      age: 25,
      positions: [{ code: 'ST', familiarity: 100 }],
      attributes: { finishing: 60, passing: 60, defending: 60, speed: 60, physical: 60, technique: 60, reflexes: 60 },
      hidden: { consistency: 60, bigGamePerformance: 60, potential: 70 },
      morale: 70,
      fitness: 100,
      history: [],
      discipline: { l: { yellowCards: 1, suspensionMatchesRemaining: 1 } },
    } as unknown as Player
    const performance = {
      playerId: 'p', minutesPlayed: 90, fitness: 70, goals: 1, assists: 0,
      yellowCards: 0, redCards: 1, injured: false, isHome: true,
    }
    const [after] = applyMatchConsequences(
      friendly,
      {
        result: { homeGoals: 1, awayGoals: 0 },
        events: [],
        playerPerformances: [performance],
      } as never,
      [player],
      '2027',
    )
    expect(after!.fitness).toBeLessThan(100)
    expect(after!.recentMatches).toHaveLength(1)
    expect(after!.history).toEqual([])
    expect(after!.discipline).toEqual(player.discipline)
  })

  it('bring less money than an official match', () => {
    const balance = (options: object) =>
      calculateWeeklyFinances(club('a', 60), [], { date: TODAY, ...options }).balance
    const [none, friendly, match] = [{}, { homeMatch: true, isFriendly: true }, { homeMatch: true }].map(balance)
    expect(friendly).toBeGreaterThan(none!)
    expect(match).toBeGreaterThan(friendly!)
  })
})
