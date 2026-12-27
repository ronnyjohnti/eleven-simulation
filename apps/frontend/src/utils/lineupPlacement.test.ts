import { describe, expect, it } from 'vitest'
import type { LineupEntry, Player } from '@eleven/shared-types'
import { placeOnFormation } from './matchPitchSlots'
import { assignPlayerToEntry, formationSlots } from './tacticsZones'

describe('placeOnFormation', () => {
  it('draws each player at their position regardless of lineup order', () => {
    const positions = ['GK', 'ST', 'CB', 'RB', 'RM', 'CM', 'LB', 'CB', 'ST', 'LM', 'CM']
    const placed = placeOnFormation(positions, '4-4-2')
    expect(new Set(placed).size).toBe(11)
    placed.forEach((slot, entry) => {
      expect(formationSlots('4-4-2')[slot]?.positions).toContain(positions[entry])
    })
  })

  it('gives everyone a distinct slot when positions do not fit the formation', () => {
    const positions = ['GK', 'LB', 'CB', 'CB', 'RB', 'LM', 'CM', 'CM', 'RM', 'ST', 'ST']
    expect(new Set(placeOnFormation(positions, '5-4-1')).size).toBe(11)
  })
})

it('drops the previous player when a lineup spot changes hands', () => {
  const entry: LineupEntry = { playerId: 'old', player: { id: 'old' } as Player, position: 'CM', slot: 3 }
  expect(assignPlayerToEntry(entry, 'new')).toEqual({ playerId: 'new', position: 'CM', slot: 3 })
})
