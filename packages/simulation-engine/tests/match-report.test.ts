import { describe, expect, it } from 'vitest'
import type { Competition, Match, Player } from '@eleven/shared-types'
import { createMatchReport, withDetails, withoutDetails } from '../src/match/report'
import { emptyMatchStats } from '../src/calendar/userMatch'
import {
  competitionAwards,
  recordMatch,
  splitOldHistory,
  sumHistory,
  withAwards,
} from '../src/season/playerRecords'

const setup = (ids: string[]) => ({
  formation: '4-4-2',
  style: 'offensive' as const,
  instructions: ['high_press' as const],
  lineup: ids.map((playerId, slot) => ({ playerId, position: 'CM', slot })),
  substitutes: ['bench'],
})
const performance = (playerId: string, isHome: boolean, minutesPlayed: number, rating?: number) => ({
  playerId,
  isHome,
  minutesPlayed,
  goals: 0,
  yellowCards: 0,
  redCards: 0,
  injured: false,
  fitness: 80,
  ...(rating === undefined ? {} : { rating }),
})

// The lineup of a finished match has who came on: c replaced b, and d replaced c
const match: Match = {
  id: 'm',
  competitionId: 'league',
  round: 3,
  homeClubId: 'h',
  awayClubId: 'v',
  date: '2026-05-01T00:00:00.000Z',
  status: 'simulated',
  result: { homeGoals: 1, awayGoals: 0 },
  seed: 1,
  events: [
    { minute: 10, type: 'goal', clubId: 'h', playerId: 'a', relatedPlayerId: 'b', description: 'x' },
    { minute: 20, type: 'tactic_highlight', clubId: 'h', description: 'x' },
    { minute: 50, type: 'substitution', clubId: 'h', playerId: 'c', relatedPlayerId: 'b', description: 'x' },
    { minute: 70, type: 'substitution', clubId: 'h', playerId: 'd', relatedPlayerId: 'c', description: 'x' },
    { minute: 80, type: 'red_card', clubId: 'v', playerId: 'z', description: 'x' },
  ],
  tactics: { home: setup(['a', 'd']), away: setup(['z']) },
  stats: { ...emptyMatchStats(), homexG: 1.234, homeShots: 9 },
  playerPerformances: [
    performance('a', true, 90, 7.84),
    performance('b', true, 50, 6.4),
    performance('c', true, 20, 6),
    performance('d', true, 20, 6),
    performance('idle', true, 0),
    performance('z', false, 80, 4),
  ],
}

describe('match report', () => {
  it('keeps the match light and brings the story back', () => {
    const light = withoutDetails(match)
    expect(Object.keys(light)).not.toContain('events')
    expect(light.result).toEqual({ homeGoals: 1, awayGoals: 0 })

    const full = withDetails(light, createMatchReport(match))
    expect(full.tactics.home.lineup.map(({ playerId }) => playerId)).toEqual(['a', 'b'])
    expect(full.events.map(({ type }) => type)).toEqual([
      'goal',
      'substitution',
      'substitution',
      'red_card',
    ])
    expect(full.stats).toMatchObject({ homexG: 1.23, homeShots: 9, homePossession: 50 })
    const played = new Map(full.playerPerformances!.map((item) => [item.playerId, item]))
    expect(played.has('idle')).toBe(false)
    expect(played.get('a')).toMatchObject({ goals: 1, minutesPlayed: 90, rating: 7.8, isHome: true })
    expect(played.get('b')).toMatchObject({ assists: 1, minutesPlayed: 50 })
    // Matches of older versions say nothing about how they defended
    expect(played.get('b')).not.toHaveProperty('defending')
    expect(played.get('c')).toMatchObject({ minutesPlayed: 20 })
    expect(played.get('z')).toMatchObject({ redCards: 1, minutesPlayed: 80, isHome: false })
  })

  it('brings back the defensive actions of who started and of who came on', () => {
    const actions = (tackles: number, duels: number) => ({
      tackles,
      interceptions: 1,
      clearances: 0,
      blocks: 2,
      saves: 0,
      duels,
      duelsWon: 3,
    })
    const own: Record<string, ReturnType<typeof actions>> = { a: actions(4, 20), c: actions(0, 9) }
    const played = (match.playerPerformances ?? []).map((item) =>
      own[item.playerId] ? { ...item, defending: own[item.playerId]! } : item,
    )
    const report = createMatchReport({ ...match, playerPerformances: played })
    const back = new Map(
      withDetails(withoutDetails(match), report).playerPerformances!.map((item) => [
        item.playerId,
        item.defending,
      ]),
    )
    expect(back.get('a')).toEqual(own['a'])
    expect(back.get('c')).toEqual(own['c'])
    expect(back.get('b')).toMatchObject({ tackles: 0, duels: 0 })
  })

  it('has no report before the match is played', () => {
    expect(createMatchReport({ ...match, status: 'scheduled' })).toBeUndefined()
    expect(withDetails(withoutDetails(match)).events).toEqual([])
  })
})

describe('player records', () => {
  const played = (seasonId: string, clubId: string, competitionId: string, rating: number, goals = 0) => ({
    seasonId,
    clubId,
    competitionId,
    goals,
    assists: 0,
    yellowCards: 1,
    redCards: 0,
    rating,
    fromBench: goals === 0,
  })
  const player = (id: string, history: Player['history']) => ({ id, history }) as Player

  it('has a line for each season, club and competition', () => {
    let history = recordMatch([], played('2026', 'h', 'league', 7, 1))
    history = recordMatch(history, played('2026', 'h', 'league', 8, 1))
    history = recordMatch(history, played('2026', 'h', 'cup', 6))
    history = recordMatch(history, played('2026', 'v', 'league', 6))
    expect(history).toHaveLength(3)
    expect(history[0]).toMatchObject({ appearances: 2, goals: 2, yellowCards: 2, averageRating: 7.5 })
    expect(sumHistory(history)).toMatchObject({
      appearances: 4,
      substituteAppearances: 2,
      goals: 2,
      averageRating: 6.75,
    })
  })

  it('archives all but the last two seasons, and everything of who retired', () => {
    const history = ['2024', '2025', '2026'].map((year) => ({
      seasonId: year,
      clubId: 'h',
      appearances: 1,
      goals: 0,
      assists: 0,
      averageRating: 6,
    }))
    const active = splitOldHistory(player('a', history))
    expect(active.old.map(({ seasonId }) => seasonId)).toEqual(['2024'])
    expect(active.player.history).toHaveLength(2)
    expect(splitOldHistory({ ...player('a', history), retired: true }).old).toHaveLength(3)
  })

  it('awards the best of an edition only once', () => {
    const line = (appearances: number, goals: number, averageRating: number) => [
      { seasonId: '2026', clubId: 'h', competitionId: 'league', appearances, goals, assists: 0, averageRating },
    ]
    const players = [
      player('scorer', line(10, 9, 7)),
      player('steady', line(10, 1, 7.6)),
      player('oneDay', line(1, 1, 9)),
    ]
    const league = { id: 'league', name: 'Liga', seasonId: '2026' } as Competition
    const awards = competitionAwards(league, players)
    expect(awards.get('scorer')).toMatchObject([{ type: 'topScorer', value: 9, competitionName: 'Liga' }])
    expect(awards.get('steady')).toMatchObject([{ type: 'mvp', value: 7.6 }])
    expect(awards.has('oneDay')).toBe(false)
    const winner = withAwards(players[0]!, awards.get('scorer'))
    expect(withAwards(winner, awards.get('scorer')).awards).toHaveLength(1)
  })
})
