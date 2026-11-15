import { describe, expect, it } from 'vitest'
import { positionRank } from './playerPositions'

describe('player position ordering', () => {
  it('uses the tactical position hierarchy instead of alphabetical order', () => {
    const positions = [
      'GK',
      'CB',
      'LB',
      'RB',
      'LWB',
      'RWB',
      'CDM',
      'CM',
      'RM',
      'LM',
      'CAM',
      'RW',
      'LW',
      'ST',
      'CF',
    ]

    expect(positions.map(positionRank)).toEqual(positions.map((_, index) => index))
    expect(positionRank('unknown')).toBe(Number.MAX_SAFE_INTEGER)
  })
})
