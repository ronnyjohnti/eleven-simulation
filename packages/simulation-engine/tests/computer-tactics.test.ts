import { describe, expect, it } from 'vitest'
import type { Club, Player, PositionCode } from '@eleven/shared-types'
import { planComputerTactics, styleForScore } from '../src'
import { teamShape } from '../src/match/strength'
import { FORMATION_POSITIONS } from '../src/match/tactics'

const squadOf = (positions: PositionCode[], level: number): Player[] =>
  positions.map((code, index) => ({
    id: `${code}-${index}`,
    name: `${index}`,
    positions: [{ code, familiarity: 100 }],
    attributes: {
      finishing: level, passing: level, defending: level, speed: level, physical: level,
      technique: level, reflexes: level,
    },
    morale: 80,
    fitness: 100,
  })) as unknown as Player[]

const club = (aiProfile: Partial<Club['aiProfile']> = {}) =>
  ({ id: 'club', reputation: 60, aiProfile: { tacticalPreference: 'balanced', ...aiProfile } }) as Club

const plan = (own: number, opponent: number, target = club(), formation = '4-3-3') =>
  planComputerTactics(
    'club',
    squadOf(FORMATION_POSITIONS[formation]!, own),
    squadOf(FORMATION_POSITIONS['4-3-3']!, opponent),
    target,
  )

describe('tactics of the clubs of the computer', () => {
  it.each(Object.keys(FORMATION_POSITIONS))('plays %s when the squad is made for it', (formation) => {
    expect(plan(70, 70, club(), formation).formation).toBe(formation)
  })

  it('obeys the formation and the attitude that a patch defines', () => {
    const tactics = plan(70, 70, club({ formation: '5-4-1', tacticalPreference: 'offensive' }))
    expect(tactics).toMatchObject({ formation: '5-4-1', style: 'offensive' })
  })

  it('defends against who is much better and attacks who is much worse', () => {
    expect(plan(60, 75)).toMatchObject({ style: 'defensive', instructions: ['counter_attack'] })
    expect(plan(75, 60).style).toBe('offensive')
    expect(plan(70, 70).style).toBe('balanced')
  })

  it('always chooses the same for the same club', () => {
    expect(plan(70, 70)).toEqual(plan(70, 70))
  })

  it('changes with the score near the end', () => {
    expect(styleForScore('balanced', 50, -1)).toBe('balanced')
    expect(styleForScore('defensive', 65, -1)).toBe('offensive')
    expect(styleForScore('offensive', 80, 1)).toBe('defensive')
    expect(styleForScore('offensive', 80, 0)).toBe('offensive')
  })

  it('sees the 4-3-3 as the reference and the 5-4-1 as the most careful shape', () => {
    const base = teamShape(FORMATION_POSITIONS['4-3-3']!)
    const careful = teamShape(FORMATION_POSITIONS['5-4-1']!)
    expect(base.attack).toBeCloseTo(1, 1)
    expect(base.defense).toBeCloseTo(1, 1)
    expect(careful.attack).toBeLessThan(base.attack)
    expect(careful.defense).toBeGreaterThan(base.defense)
  })
})
