import { describe, expect, it } from 'vitest'
import type { Player } from '@eleven/shared-types'
import { generateYouthIntake } from '../src/youth/academy'

const SEEDS = Array.from({ length: 200 }, (_, index) => index * 7919)
const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length
const outfield = ({ attributes }: Player) =>
  mean([attributes.finishing, attributes.passing, attributes.defending, attributes.speed])

describe('youth academy', () => {
  it('reveals better players at each step of the academy', () => {
    const levels = [1, 5, 10, 15, 20].map((level) =>
      SEEDS.flatMap((seed) => generateYouthIntake('club', level, seed)),
    )
    for (const measure of [outfield, (player: Player) => player.hidden.potential]) {
      const averages = levels.map((players) => mean(players.map(measure)))
      expect(averages).toEqual([...averages].sort((a, b) => a - b))
      expect(averages.at(-1)! - averages[0]!).toBeGreaterThan(8)
    }
  })

  it('keeps every value in range and the same players for the same seed', () => {
    for (const level of [1, 20]) {
      for (const seed of SEEDS) {
        const players = generateYouthIntake('club', level, seed)
        expect(players.length).toBeGreaterThanOrEqual(3)
        expect(players).toEqual(generateYouthIntake('club', level, seed))
        for (const player of players) {
          const values = [...Object.values(player.attributes), player.hidden.potential]
          expect(Math.min(...values)).toBeGreaterThanOrEqual(10)
          expect(Math.max(...values)).toBeLessThanOrEqual(100)
        }
      }
    }
  })
})
