import { describe, expect, it } from 'vitest'
import type { MatchStats, Player } from '@eleven/shared-types'
import { describeMatchStats, statsAtShare } from './matchStats'
import { calculatePlayerOverall } from './playerPositions'

const stats: MatchStats = {
  homePossession: 60, awayPossession: 40, homeShots: 12, awayShots: 6, homeShotsOnTarget: 5,
  awayShotsOnTarget: 2, homeFouls: 10, awayFouls: 14, homeYellowCards: 1, awayYellowCards: 2,
  homeRedCards: 0, awayRedCards: 1, homexG: 1.5, awayxG: 0.5, homeCorners: 6, awayCorners: 3,
  homeTackles: 15, awayTackles: 20, homePasses: 500, awayPasses: 300, homePassesCompleted: 425,
  awayPassesCompleted: 225,
}
const rowsOf = (value: MatchStats) => describeMatchStats(value, (key) => key)

describe('board of a match', () => {
  it('shows the passes with their accuracy and the counted corners', () => {
    const rows = new Map(rowsOf(stats).map((row) => [row.key, row]))
    expect(rows.get('passes')).toMatchObject({ homeDisplay: '500 (85%)', awayDisplay: '300 (75%)' })
    expect(rows.get('corners')).toMatchObject({ homeDisplay: '6', barHomePct: 67 })
  })

  it('leaves out what an older match did not count', () => {
    const { homeCorners, awayCorners, ...older } = stats
    expect([homeCorners, awayCorners]).toEqual([6, 3])
    expect(rowsOf(older).map(({ key }) => key)).not.toContain('corners')
  })

  it('counts up along a replay, but not the possession', () => {
    const half = statsAtShare(stats, 0.5)
    expect(half).toMatchObject({ homePossession: 60, homeShots: 6, homePasses: 250, homexG: 0.75 })
  })
})

describe('overall of a player', () => {
  const player = (code: string, attributes: Partial<Player['attributes']>) =>
    ({
      positions: [{ code, familiarity: 100 }],
      attributes: {
        finishing: 50, passing: 60, defending: 50, speed: 70, physical: 70, technique: 65, reflexes: 20,
        ...attributes,
      },
    }) as unknown as Player

  it('looks at what the position asks for', () => {
    const striker = player('ST', { finishing: 85, defending: 25 })
    expect(calculatePlayerOverall(striker)).toBeGreaterThan(
      calculatePlayerOverall(player('CB', { finishing: 85, defending: 25 })),
    )
    // Defending better does not make a much better striker
    const complete = player('ST', { finishing: 85, defending: 75 })
    expect(calculatePlayerOverall(complete) - calculatePlayerOverall(striker)).toBeLessThan(4)
  })
})
