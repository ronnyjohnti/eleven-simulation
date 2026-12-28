import { describe, expect, it } from 'vitest'
import type { Player, PositionCode, TacticalSetup } from '@eleven/shared-types'
import { buildAutoPickSetup } from './tacticsZones'

const player = (id: string, level: number, ...codes: PositionCode[]) =>
  ({
    id,
    name: id,
    fitness: 100,
    positions: codes.map((code, index) => ({ code, familiarity: 100 - index * 20 })),
    attributes: {
      finishing: level,
      passing: level,
      defending: level,
      speed: level,
      physical: level,
      technique: level,
      reflexes: level,
    },
  }) as unknown as Player

const setup: TacticalSetup = {
  formation: '4-3-3',
  style: 'balanced',
  instructions: [],
  lineup: [],
  substitutes: [],
}

describe('first lineup', () => {
  it('puts everyone in the position he plays, even when others are better players', () => {
    const squad = [
      player('gk', 60, 'GK'),
      player('gk2', 80, 'GK'),
      player('lb', 60, 'LB'),
      player('cb1', 60, 'CB'),
      player('cb2', 60, 'CB'),
      player('rb', 60, 'RB'),
      player('cm1', 60, 'CM'),
      player('cm2', 60, 'CM'),
      player('lw', 60, 'LW'),
      player('st', 60, 'ST'),
      player('rw', 60, 'RW'),
      // Far better than the defenders, but there is only one spot for them
      ...['cdm1', 'cdm2', 'cdm3'].map((id) => player(id, 85, 'CDM')),
      ...['st2', 'st3'].map((id) => player(id, 85, 'ST')),
    ]
    const { lineup } = buildAutoPickSetup(setup, squad, '4-3-3', ({ id }) => id === 'gk2')!
    expect(lineup).toHaveLength(11)
    const positionOf = new Map(lineup.map(({ playerId, position }) => [playerId, position]))
    expect(positionOf.get('gk')).toBe('GK')
    expect(positionOf.get('cb1')).toBe('CB')
    expect(positionOf.get('cb2')).toBe('CB')
    expect(positionOf.get('lb')).toBe('LB')
    expect(positionOf.get('rb')).toBe('RB')
    expect(positionOf.has('gk2')).toBe(false)
    expect(lineup.filter(({ playerId }) => playerId!.startsWith('cdm'))).toHaveLength(1)
  })
})
