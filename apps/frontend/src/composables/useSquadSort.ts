import { computed, ref } from 'vue'
import type { Player, PlayerAttributes } from '@eleven/shared-types'
import { sumHistory } from '@eleven/simulation-engine'
import { useScreenState } from './useScreenState'
import type { SortState } from './useTableSort'
import { calculatePlayerOverall, comparePlayerPosition } from '@/utils/playerPositions'

type StatKey = 'appearances' | 'goals' | 'assists' | 'averageRating'
export type SquadSortKey =
  | 'shirtNumber'
  | 'name'
  | 'position'
  | 'contract'
  | 'overall'
  | 'age'
  | 'value'
  | 'salary'
  | 'fitness'
  | 'morale'
  | StatKey
  | keyof PlayerAttributes

/** Read from the start: names from A, positions from the goal, contracts from the first to end. */
const ASCENDING_FIRST: SquadSortKey[] = ['shirtNumber', 'name', 'position', 'contract']
const STATS: SquadSortKey[] = ['appearances', 'goals', 'assists', 'averageRating']

/** The players of a squad in the order chosen in the header of a table, and their season so far. */
export function useSquadSort(players: () => Player[], remember?: string) {
  const initial = (): SortState<SquadSortKey> => ({ key: 'overall', order: 'desc' })
  const sort = remember
    ? useScreenState<SortState<SquadSortKey>>(`${remember}.sort`, initial)
    : ref<SortState<SquadSortKey>>(initial())

  /** Season in progress, or the last one until the first match of the next. */
  const season = computed(() =>
    players()
      .flatMap((player) => player.history ?? [])
      .reduce((last, { seasonId }) => (seasonId > last ? seasonId : last), ''),
  )
  const stats = computed(
    () =>
      new Map(
        players().map((player) => [
          player.id,
          sumHistory((player.history ?? []).filter(({ seasonId }) => seasonId === season.value)),
        ]),
      ),
  )
  const statsOf = (player: Player) => stats.value.get(player.id) ?? sumHistory([])

  function numberOf(player: Player, key: SquadSortKey): number {
    if (STATS.includes(key)) return statsOf(player)[key as StatKey]
    if (key in player.attributes) return player.attributes[key as keyof PlayerAttributes]
    if (key === 'overall') return calculatePlayerOverall(player)
    return player[key as 'age' | 'value' | 'salary' | 'fitness' | 'morale'] ?? 0
  }

  function compare(a: Player, b: Player, key: SquadSortKey): number {
    if (key === 'name') return a.name.localeCompare(b.name)
    if (key === 'position') return comparePlayerPosition(a, b)
    if (key === 'contract') return a.contractUntil.localeCompare(b.contractUntil)
    if (key === 'shirtNumber') return (a.shirtNumber ?? 0) - (b.shirtNumber ?? 0)
    return numberOf(a, key) - numberOf(b, key)
  }

  const sorted = computed(() => {
    const { key, order } = sort.value
    const direction = order === 'asc' ? 1 : -1
    return [...players()].sort((a, b) => {
      // Without a shirt there is no number to compare: those stay at the end either way
      if (key === 'shirtNumber' && !a.shirtNumber !== !b.shirtNumber) return a.shirtNumber ? -1 : 1
      return (
        compare(a, b, key) * direction ||
        compare(b, a, 'overall') ||
        compare(a, b, 'name')
      )
    })
  })

  function sortBy(key: SquadSortKey): void {
    if (sort.value.key === key) sort.value.order = sort.value.order === 'asc' ? 'desc' : 'asc'
    else sort.value = { key, order: ASCENDING_FIRST.includes(key) ? 'asc' : 'desc' }
  }

  return { sort, sortBy, sorted, statsOf }
}
