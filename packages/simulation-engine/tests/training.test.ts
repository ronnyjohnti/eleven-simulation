import { describe, expect, it } from 'vitest'
import type { Player } from '@eleven/shared-types'
import { applyWeeklyTraining } from '../src/training'

function createPlayer(overrides: Partial<Player> = {}): Player {
  return {
    id: 'player-1',
    name: 'Test Player',
    age: 18,
    gender: 'male',
    nationality: 'BR',
    dominantFoot: 'right',
    positions: [{ code: 'CM', familiarity: 100 }],
    attributes: {
      finishing: 50,
      passing: 50,
      defending: 50,
      speed: 50,
      physical: 50,
      technique: 50,
      reflexes: 50,
    },
    hidden: { consistency: 10, bigGamePerformance: 10, potential: 90 },
    morale: 70,
    fitness: 60,
    contractUntil: '2027-01-01',
    salary: 1000,
    value: 1000000,
    clubId: 'club-1',
    history: [],
    ...overrides,
  }
}

describe('weekly training', () => {
  it('scales attribute development and fatigue by intensity', () => {
    const player = createPlayer()
    const trained = applyWeeklyTraining([player], {
      focus: 'physical',
      intensity: 80,
    })[0]

    expect(trained?.attributes.physical).toBeCloseTo(50.16)
    expect(trained?.attributes.speed).toBeCloseTo(50.16)
    expect(trained?.fitness).toBeCloseTo(56.8)
    expect(player.attributes.physical).toBe(50)
    expect(player.fitness).toBe(60)
  })

  it('develops less with age and near the potential', () => {
    const gain = (age: number, potential = 90) => {
      const hidden = { consistency: 10, bigGamePerformance: 10, potential }
      const [trained] = applyWeeklyTraining([createPlayer({ age, hidden })], {
        focus: 'technical',
        intensity: 100,
      })
      return trained!.attributes.technique - 50
    }
    expect(gain(18)).toBeGreaterThan(gain(23))
    expect(gain(23)).toBeGreaterThan(gain(27))
    expect(gain(29)).toBe(0)
    expect(gain(36)).toBe(0)
    expect(gain(18, 55)).toBeLessThan(gain(18) / 2)
    expect(gain(18, 45)).toBe(0)
  })

  it('technical training improves the reflexes of a goalkeeper', () => {
    const keeper = createPlayer({ positions: [{ code: 'GK', familiarity: 100 }] })
    const [trained] = applyWeeklyTraining([keeper], { focus: 'technical', intensity: 100 })
    expect(trained!.attributes.reflexes).toBeGreaterThan(50)
    expect(trained!.attributes.finishing).toBe(50)
  })

  it('rest improves fitness without training attributes', () => {
    const trained = applyWeeklyTraining([createPlayer()], {
      focus: 'rest',
      intensity: 80,
    })[0]

    expect(trained?.fitness).toBe(68)
    expect(trained?.attributes).toEqual(createPlayer().attributes)
  })

  it('rejects intensity outside the supported range', () => {
    expect(() =>
      applyWeeklyTraining([createPlayer()], { focus: 'technical', intensity: 101 }),
    ).toThrow('between 0 and 100')
  })
})
