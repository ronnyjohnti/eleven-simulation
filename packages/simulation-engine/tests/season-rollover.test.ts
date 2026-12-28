import { describe, expect, it } from 'vitest'
import type { Competition, Match, Player } from '@eleven/shared-types'
import {
  buildSeasonSnapshot,
  createNextSeasonCompetition,
  isSeasonComplete,
  rolloverPlayersForNewSeason,
} from '../src'

function makePlayer(id: string, clubId: string, age = 22): Player {
  return {
    id,
    name: `Player ${id}`,
    age,
    gender: 'male',
    nationality: 'BRA',
    dominantFoot: 'right',
    clubId,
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
      consistency: 75,
      bigGamePerformance: 70,
      potential: 82,
    },
    morale: 50,
    fitness: 70,
    contractUntil: '2025-12-31T00:00:00.000Z',
    salary: 20_000,
    value: 1_000_000,
    history: [],
  }
}

describe('season rollover', () => {
  const competition: Competition = {
    id: 'br-serie-a',
    name: 'Série A',
    type: 'league',
    gender: 'male',
    seasonId: '2025',
    clubIds: ['c1', 'c2', 'c3', 'c4'],
    rounds: [{ number: 1, matchIds: ['m1', 'm2'] }],
    rules: {
      teamCount: 4,
      foreignPlayerLimit: 5,
      transferWindows: [],
      promotionSpots: 0,
      relegationSpots: 1,
      pointsForWin: 3,
    },
  }

  const line = (goals: number, assists: number, averageRating: number) => [
    {
      seasonId: '2025',
      clubId: 'c1',
      competitionId: 'br-serie-a',
      appearances: 1,
      goals,
      assists,
      averageRating,
    },
  ]
  const players = [
    { ...makePlayer('p1', 'c1', 22), history: line(2, 0, 8) },
    { ...makePlayer('p2', 'c1', 25), history: line(1, 2, 7.5) },
    makePlayer('p3', 'c2', 28),
  ]

  const emptyTactics = {
    formation: '4-3-3' as const,
    style: 'balanced' as const,
    instructions: [],
    lineup: [],
    substitutes: [],
  }
  const emptyStats = {
    homePossession: 50,
    awayPossession: 50,
    homeShots: 0,
    awayShots: 0,
    homeShotsOnTarget: 0,
    awayShotsOnTarget: 0,
    homeFouls: 0,
    awayFouls: 0,
    homeYellowCards: 0,
    awayYellowCards: 0,
    homeRedCards: 0,
    awayRedCards: 0,
    homexG: 0,
    awayxG: 0,
  }

  const matches: Match[] = [
    {
      id: 'm1',
      competitionId: 'br-serie-a',
      round: 1,
      homeClubId: 'c1',
      awayClubId: 'c2',
      date: '2025-05-01T00:00:00.000Z',
      status: 'simulated',
      result: { homeGoals: 3, awayGoals: 0 },
      events: [
        { minute: 10, type: 'goal', clubId: 'c1', playerId: 'p1', relatedPlayerId: 'p2', description: 'goal' },
        { minute: 40, type: 'goal', clubId: 'c1', playerId: 'p1', relatedPlayerId: 'p2', description: 'goal' },
        { minute: 80, type: 'goal', clubId: 'c1', playerId: 'p2', description: 'goal' },
      ],
      tactics: { home: emptyTactics, away: emptyTactics },
      stats: emptyStats,
      seed: 1,
    },
    {
      id: 'm2',
      competitionId: 'br-serie-a',
      round: 1,
      homeClubId: 'c3',
      awayClubId: 'c4',
      date: '2025-05-01T00:00:00.000Z',
      status: 'simulated',
      result: { homeGoals: 1, awayGoals: 1 },
      events: [],
      tactics: { home: emptyTactics, away: emptyTactics },
      stats: emptyStats,
      seed: 2,
    },
  ]

  it('detects season completion and builds snapshot with champion, relegated, and top scorer', () => {
    expect(isSeasonComplete(matches)).toBe(true)
    expect(isSeasonComplete([{ ...matches[0]!, status: 'scheduled' }])).toBe(false)

    const snapshot = buildSeasonSnapshot(competition, matches, players, '2025-12-01T00:00:00.000Z')
    expect(snapshot.year).toBe(2025)
    expect(snapshot.summary.championId).toBe('c1')
    expect(snapshot.summary.relegatedIds).toEqual(['c2'])
    expect(snapshot.summary.topScorerId).toBe('p1')
    expect(snapshot.summary.topAssistsId).toBe('p2')
    expect(snapshot.summary.mvpId).toBe('p1')
  })

  it('ages players, keeps their history, leaves contracts alone, and builds next season calendar', () => {
    const rolled = rolloverPlayersForNewSeason(
      players,
      '2026-01-05T00:00:00.000Z',
      ['old-cup'],
    )
    const p1 = rolled.find((p) => p.id === 'p1')!
    expect(p1.age).toBe(23)
    expect(p1.history).toHaveLength(1)
    expect(p1.history[0]).toMatchObject({ seasonId: '2025', goals: 2, appearances: 1 })
    // Contracts end by themselves in the weeks, not at the turn of the season
    expect(p1.contractUntil).toBe('2025-12-31T00:00:00.000Z')

    const next = createNextSeasonCompetition(competition, 2026, new Date('2026-01-05T00:00:00.000Z'))
    expect(next.competition.seasonId).toBe('2026')
    expect(next.competition.rounds.length).toBe(6)
    expect(next.matches).toHaveLength(12)
    expect(next.matches.every((m) => m.status === 'scheduled')).toBe(true)
  })
})
