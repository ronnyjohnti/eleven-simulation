import { describe, expect, it } from 'vitest'
import type { Competition, SeasonSnapshot } from '@eleven/shared-types'
import { careerSeasons } from './careerHistory'

const league = (seasonId: string, order: string[]) =>
  ({
    id: `league_${seasonId}`,
    name: 'League',
    type: 'league',
    seasonId,
    clubIds: ['a', 'b'],
    standings: order.map((clubId) => ({ clubId, points: 3 })),
  }) as unknown as Competition
const cup = (seasonId: string, championId?: string) =>
  ({ id: `cup_${seasonId}`, name: 'Cup', type: 'cup', seasonId, clubIds: ['a', 'b'], championId }) as Competition
const snapshot = (year: number, managedClubId?: string) =>
  ({
    seasonId: String(year),
    year,
    createdAt: '',
    summary: { championId: 'a', relegatedIds: [], promotedIds: [] },
    ...(managedClubId ? { managedClubId } : {}),
  }) as SeasonSnapshot

describe('career history', () => {
  it('follows the club managed in each season, with the titles it won', () => {
    const seasons = careerSeasons(
      [snapshot(2025, 'b'), snapshot(2026)],
      [league('2025', ['a', 'b']), cup('2025', 'b'), league('2026', ['a', 'b']), cup('2026', 'b')],
      'a',
    )
    expect(seasons).toMatchObject([
      { year: 2026, clubId: 'a', position: 1, titles: ['League'] },
      { year: 2025, clubId: 'b', position: 2, titles: ['Cup'] },
    ])
  })

  it('shows the current season first, without counting the lead as a title', () => {
    const seasons = careerSeasons(
      [snapshot(2025, 'a')],
      [league('2025', ['b', 'a']), league('2026', ['a', 'b']), cup('2026', 'a')],
      'a',
    )
    expect(seasons).toMatchObject([
      { year: 2026, position: 1, titles: ['Cup'], snapshot: null },
      { year: 2025, position: 2, titles: [] },
    ])
  })
})
