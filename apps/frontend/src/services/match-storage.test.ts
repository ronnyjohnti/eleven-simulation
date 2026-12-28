import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import type { Competition, Match, MatchReport, Player } from '@eleven/shared-types'
import { createDb } from '@/db'
import type { SaveDatabase } from '@/db/saveDatabase'
import {
  convertOlderMatches,
  countOlderBenchEntries,
  getCompetitionWithDetails,
  getMatchWithDetails,
  hasOlderMatches,
} from './match-storage'

const player = (id: string, history: Player['history']) =>
  ({ id, name: id, clubId: 'v', positions: [{ code: 'ST', familiarity: 100 }], history }) as Player

const setup = (id: string) => ({
  formation: '4-3-3',
  style: 'balanced' as const,
  instructions: [],
  lineup: [{ playerId: id, position: 'ST' as const }],
  substitutes: [],
})

/** A match as the saves kept it before the reports: p played for the home club. */
const olderMatch = (id: string, competitionId: string, played: boolean): Match => ({
  id,
  competitionId,
  round: 1,
  homeClubId: 'h',
  awayClubId: 'v',
  date: '2025-05-01T00:00:00.000Z',
  status: played ? 'simulated' : 'scheduled',
  ...(played ? { result: { homeGoals: 1, awayGoals: 0 } } : {}),
  seed: 1,
  events: played
    ? [{ minute: 5, type: 'goal', clubId: 'h', playerId: 'p', description: 'x' }]
    : [],
  tactics: { home: setup('p'), away: setup('q') },
  stats: { homeShots: 3 } as Match['stats'] & object,
  ...(played
    ? {
        playerPerformances: ['p', 'q', 'bench'].map((playerId) => ({
          playerId,
          minutesPlayed: playerId === 'bench' ? 0 : 90,
          goals: playerId === 'p' ? 1 : 0,
          yellowCards: 0,
          redCards: 0,
          injured: false,
          fitness: 80,
        })),
      }
    : {}),
})

describe('conversion of older saves', () => {
  let db: SaveDatabase
  afterEach(() => db.delete())

  it('counts who came on in the matches from before the history kept it', async () => {
    db = createDb('bench') as SaveDatabase
    const line = (clubId: string, competitionId: string | undefined, appearances: number) =>
      ({ seasonId: '2026', clubId, competitionId, appearances, goals: 0, assists: 0, averageRating: 6 })
    await db.players.bulkPut([
      player('p', [line('h', 'liga', 3), line('h', 'copa', 1)] as Player['history']),
      player('q', [line('v', undefined, 9)] as Player['history']),
    ])
    const report = (id: string, rating: number | null) =>
      ({ id, competitionId: 'liga', home: { bench: [['p', rating]] }, away: { bench: [] } })
    await db.match_reports.bulkPut(
      [report('1', 6), report('2', 7), report('3', null)] as unknown as MatchReport[],
    )
    await countOlderBenchEntries(db)
    const counts = async (id: string) =>
      (await db.players.get(id))!.history.map((item) => item.substituteAppearances)
    expect(await counts('p')).toEqual([2, 0])
    expect(await counts('q')).toEqual([undefined])
  })

  it('moves the matches to reports and rebuilds the lines and awards of the players', async () => {
    db = createDb('conversion') as SaveDatabase
    const edition = (id: string, seasonId: string) =>
      ({ id, name: 'Liga', type: 'league', seasonId, clubIds: ['h', 'v'] }) as unknown as Competition
    await db.competitions.bulkPut([edition('liga', '2025'), edition('liga_s2026', '2026')])
    const total = (seasonId: string, appearances: number) => ({
      seasonId,
      clubId: 'v',
      appearances,
      goals: 1,
      assists: 0,
      averageRating: 7,
    })
    // 2023 and 2024 have no matches left to rebuild, so their sums stay, but in the archive
    await db.players.bulkPut([
      player('p', [total('2023', 30), total('2024', 30), total('2025', 1)]),
      player('q', []),
    ])
    await db.matches.bulkPut([
      olderMatch('old', 'liga', true),
      olderMatch('new', 'liga_s2026', true),
      olderMatch('next', 'liga_s2026', false),
    ])

    expect(await hasOlderMatches(db)).toBe(true)
    await convertOlderMatches(db)
    expect(await hasOlderMatches(db)).toBe(false)

    expect((await db.matches.toArray()).every((match) => !match.events && !match.tactics)).toBe(true)
    expect(await db.match_reports.count()).toBe(2)
    const full = await getMatchWithDetails(db, 'old')
    expect(full!.events).toMatchObject([{ type: 'goal', playerId: 'p', clubId: 'h' }])
    expect(full!.playerPerformances).toHaveLength(2)
    expect(full!.playerPerformances![0]!.rating).toBeGreaterThan(6)
    expect(await getCompetitionWithDetails(db, 'liga_s2026')).toHaveLength(2)

    const scorer = (await db.players.get('p'))!
    // He played for the home club, whatever the club he is in now
    expect(scorer.history).toMatchObject([
      { seasonId: '2025', clubId: 'h', competitionId: 'liga', goals: 1 },
      { seasonId: '2026', clubId: 'h', competitionId: 'liga_s2026', goals: 1 },
    ])
    expect((await db.player_archives.get('p'))!.history.map(({ seasonId }) => seasonId)).toEqual([
      '2023',
      '2024',
    ])
    // Only the edition that ended has awards
    expect(scorer.awards?.map(({ type, seasonId }) => [type, seasonId])).toEqual([
      ['topScorer', '2025'],
      ['mvp', '2025'],
    ])
  })
})
