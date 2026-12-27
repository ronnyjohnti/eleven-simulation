import { describe, expect, it } from 'vitest'
import type { Match, MatchResult } from '@eleven/shared-types'
import {
  clubRecord,
  cupRounds,
  currentStepIndex,
  groupByMonth,
  matchOutcome,
  matchSteps,
  monthDays,
  recentMatches,
  shiftMonth,
} from './fixtures'
import { competitionTotals, rankChanges, standingsBySide } from './competitionStats'

function match(
  round: number,
  homeClubId: string,
  awayClubId: string,
  result?: MatchResult,
  date = `2025-01-0${round}T00:00:00.000Z`,
): Match {
  return {
    id: `${round}-${homeClubId}-${awayClubId}`,
    round,
    homeClubId,
    awayClubId,
    date,
    status: result ? 'simulated' : 'scheduled',
    events: [],
    ...(result ? { result } : {}),
  } as unknown as Match
}
const score = (homeGoals: number, awayGoals: number): MatchResult => ({ homeGoals, awayGoals })

describe('club fixtures', () => {
  it('reads the outcome from the club side and counts a shootout as won or lost', () => {
    const tie = match(1, 'a', 'b', { ...score(1, 1), penalties: { home: 3, away: 4 } })
    expect(matchOutcome(tie, 'a')).toBe('loss')
    expect(matchOutcome(tie, 'b')).toBe('win')
    expect(matchOutcome(match(1, 'a', 'b', score(0, 0)), 'a')).toBe('draw')
    expect(matchOutcome(match(1, 'a', 'b'), 'a')).toBeNull()
  })

  it('adds up the record and the form, ignoring matches not played', () => {
    const matches = [match(3, 'a', 'c'), match(2, 'b', 'a', score(0, 2)), match(1, 'a', 'b', score(1, 3))]
    expect(clubRecord(matches, 'a')).toEqual({
      played: 2,
      won: 1,
      drawn: 0,
      lost: 1,
      goalsFor: 3,
      goalsAgainst: 3,
    })
    expect(recentMatches(matches, 'a').map((item) => item.round)).toEqual([1, 2])
    const steps = matchSteps(matches)
    expect(steps[currentStepIndex(steps)]?.round).toBe(3)
  })

  it('groups by month and builds whole weeks, in UTC', () => {
    const groups = groupByMonth([
      match(2, 'a', 'b', undefined, '2025-02-01T00:00:00.000Z'),
      match(1, 'a', 'b', undefined, '2025-01-31T00:00:00.000Z'),
    ])
    expect(groups.map((group) => group.key)).toEqual(['2025-01', '2025-02'])

    const sundayFirst = monthDays('2025-01', 0)
    expect(sundayFirst[0]).toEqual({ key: '2024-12-29', day: 29, inMonth: false })
    expect(sundayFirst).toHaveLength(35)
    expect(monthDays('2025-01', 1)[0]?.key).toBe('2024-12-30')
    expect(shiftMonth('2025-12', 1)).toBe('2026-01')
    expect(shiftMonth('2025-01', -1)).toBe('2024-12')
  })
})

describe('cup rounds', () => {
  it('names each round by the clubs left, with the ones that skip the first', () => {
    const cup = { clubIds: ['a', 'b', 'c', 'd', 'e'] }
    const rounds = cupRounds(cup, [
      match(1, 'd', 'e', score(0, 1)),
      match(2, 'a', 'b', { ...score(1, 1), penalties: { home: 5, away: 4 } }),
      match(2, 'c', 'e', score(2, 0)),
      match(3, 'c', 'a'),
    ])
    expect(rounds.map((round) => round.stage)).toEqual(['quarterFinal', 'semiFinal', 'final'])
    expect(rounds[0]?.byeClubIds).toEqual(['a', 'b', 'c'])
    expect(rounds[1]?.byeClubIds).toEqual([])
  })

  it('separates the matchdays of a group phase and drops who did not qualify', () => {
    const inGroup = (matchday: number, item: Match): Match => ({ ...item, matchday, group: 0 })
    const matches = [
      inGroup(2, match(1, 'c', 'd', score(1, 0))),
      inGroup(1, match(1, 'a', 'b', score(1, 0))),
      match(2, 'a', 'c'),
    ]
    expect(matchSteps(matches).map(({ key }) => key)).toEqual(['1-1', '1-2', '2-0'])
    const cup = {
      clubIds: ['a', 'b', 'c', 'd'],
      phaseClubs: { 2: ['a', 'c'] },
      rules: { cupPhases: [{ kind: 'groups' as const, weeks: [0, 1] }, { weeks: [3] }] },
    }
    const rounds = cupRounds(cup, matches)
    expect(rounds.map(({ stage }) => stage)).toEqual(['groups', 'final'])
    expect(rounds[0]?.ties).toEqual([])
    expect(rounds[1]?.byeClubIds).toEqual([])
  })
})

describe('competition statistics', () => {
  const league = { clubIds: ['a', 'b'], rules: { pointsForWin: 3 } } as never
  const matches = [match(1, 'a', 'b', score(3, 0)), match(2, 'b', 'a', score(4, 0)), match(3, 'a', 'b')]

  it('splits the table by side and tells who moved', () => {
    expect(standingsBySide(league, matches, 'home').map((r) => [r.clubId, r.played, r.points])).toEqual([
      ['b', 1, 3],
      ['a', 1, 3],
    ])
    expect(standingsBySide(league, matches, 'away').every((row) => row.points === 0)).toBe(true)
    expect(rankChanges(league, matches)).toEqual({ a: -1, b: 1 })
  })

  it('summarises goals and the biggest win', () => {
    const totals = competitionTotals(matches)
    expect(totals).toMatchObject({ played: 2, total: 3, goals: 7, goalsPerMatch: 3.5, homeWinPct: 100, awayWinPct: 0 })
    expect(totals.biggestWin?.round).toBe(2)
    expect(competitionTotals([]).biggestWin).toBeNull()
  })
})
