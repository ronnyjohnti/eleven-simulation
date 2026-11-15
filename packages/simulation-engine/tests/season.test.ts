import { describe, expect, it } from 'vitest'
import type { Standing } from '@eleven/shared-types'
import { applyPromotionRelegation } from '../src/competition/season'

function makeStandings(prefix: string, count: number): Standing[] {
  return Array.from({ length: count }, (_, i) => ({
    clubId: `${prefix}_${i + 1}`,
    played: 38,
    won: count - i,
    drawn: 0,
    lost: i,
    goalsFor: 50 - i,
    goalsAgainst: 20 + i,
    points: (count - i) * 3,
  }))
}

describe('promotion and relegation', () => {
  it('relegates bottom 4 of Serie A and promotes top 4 of Serie B', () => {
    const serieA = makeStandings('a', 20)
    const serieB = makeStandings('b', 20)

    const res = applyPromotionRelegation(serieA, serieB, 4, 4)

    expect(res.championId).toBe('a_1')
    expect(res.relegatedIds).toEqual(['a_17', 'a_18', 'a_19', 'a_20'])
    expect(res.promotedIds).toEqual(['b_1', 'b_2', 'b_3', 'b_4'])
    expect(res.nextSerieAClubIds).toHaveLength(20)
    expect(res.nextSerieBClubIds).toHaveLength(20)
    expect(res.nextSerieAClubIds).toContain('b_1')
    expect(res.nextSerieAClubIds).not.toContain('a_20')
    expect(res.nextSerieBClubIds).toContain('a_20')
    expect(res.nextSerieBClubIds).not.toContain('b_1')
  })
})
