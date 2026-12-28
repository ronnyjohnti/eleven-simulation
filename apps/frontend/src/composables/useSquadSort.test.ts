import { describe, expect, it } from 'vitest'
import type { Player } from '@eleven/shared-types'
import { useSquadSort } from './useSquadSort'

const LEVEL = { finishing: 50, passing: 50, defending: 50, speed: 50, physical: 50, technique: 50 }

function player(id: string, level: number, extra: Partial<Player> = {}): Player {
  return {
    id,
    name: id,
    age: 25,
    positions: [{ code: 'ST', familiarity: 100 }],
    attributes: { ...LEVEL, finishing: level, reflexes: 10 },
    contractUntil: '2027-12-31',
    history: [],
    ...extra,
  } as unknown as Player
}
const season = (seasonId: string, goals: number) => ({
  seasonId,
  clubId: 'club',
  appearances: 10,
  goals,
  assists: 0,
  averageRating: 7,
})

describe('useSquadSort', () => {
  const squad = [
    player('Bruno', 90, { shirtNumber: 9, history: [season('2026', 3)] }),
    player('Ana', 60, { history: [season('2025', 30), season('2026', 8)] }),
    player('Caio', 75, { shirtNumber: 1, positions: [{ code: 'GK', familiarity: 100 }] }),
  ]
  const names = (list: Player[]) => list.map(({ name }) => name)

  it('starts with the best players and turns around on a second click', () => {
    const { sorted, sortBy } = useSquadSort(() => squad)
    const best = names(sorted.value)
    expect(best.indexOf('Bruno')).toBeLessThan(best.indexOf('Ana'))
    sortBy('overall')
    expect(names(sorted.value)).toEqual([...best].reverse())
  })

  it('starts names from A and positions from the goal', () => {
    const { sorted, sortBy } = useSquadSort(() => squad)
    sortBy('name')
    expect(names(sorted.value)).toEqual(['Ana', 'Bruno', 'Caio'])
    sortBy('position')
    expect(names(sorted.value)[0]).toBe('Caio')
  })

  it('keeps who has no shirt at the end either way', () => {
    const { sorted, sortBy } = useSquadSort(() => squad)
    sortBy('shirtNumber')
    expect(names(sorted.value)).toEqual(['Caio', 'Bruno', 'Ana'])
    sortBy('shirtNumber')
    expect(names(sorted.value)).toEqual(['Bruno', 'Caio', 'Ana'])
  })

  it('counts only the goals of the season', () => {
    const { sorted, sortBy, statsOf } = useSquadSort(() => squad)
    sortBy('goals')
    expect(names(sorted.value)).toEqual(['Ana', 'Bruno', 'Caio'])
    expect(statsOf(squad[1]!).goals).toBe(8)
  })
})
