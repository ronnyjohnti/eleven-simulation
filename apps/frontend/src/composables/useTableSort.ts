import { computed, ref, type ComputedRef, type Ref } from 'vue'
import { useScreenState } from './useScreenState'

export interface SortState<K extends string> {
  key: K
  order: 'asc' | 'desc'
}

/** What each column compares; an empty text stays at the end in both orders. */
export type SortColumns<Row, K extends string> = Record<K, (row: Row) => string | number>

interface Options<K extends string> {
  initial: SortState<K>
  /** Name under which the order is remembered until the career is closed. */
  remember?: string
  /** Columns of numbers that make more sense from the smallest. The ones of text always do. */
  ascendingFirst?: K[]
}

/** The rows of a table in the order chosen in its headers, which are `SortHeader`s. */
export function useTableSort<Row, K extends string>(
  rows: () => Row[],
  columns: SortColumns<Row, K>,
  { initial, remember, ascendingFirst = [] }: Options<NoInfer<K>>,
): { sort: Ref<SortState<K>>; sortBy: (key: K) => void; sorted: ComputedRef<Row[]> } {
  const start = () => ({ ...initial })
  const sort = remember
    ? useScreenState<SortState<K>>(`${remember}.sort`, start)
    : (ref(start()) as Ref<SortState<K>>)

  const sorted = computed(() => {
    const { key, order } = sort.value
    const direction = order === 'asc' ? 1 : -1
    return rows()
      .map((row) => ({ row, value: columns[key](row) }))
      .sort((a, b) => {
        if (typeof a.value === 'number' && typeof b.value === 'number') {
          return (a.value - b.value) * direction
        }
        const [one, other] = [String(a.value), String(b.value)]
        if (!one || !other) return Number(!one) - Number(!other)
        return one.localeCompare(other) * direction
      })
      .map(({ row }) => row)
  })

  function sortBy(key: K): void {
    if (sort.value.key === key) {
      sort.value.order = sort.value.order === 'asc' ? 'desc' : 'asc'
      return
    }
    const [first] = rows()
    const isText = first !== undefined && typeof columns[key](first) === 'string'
    sort.value = { key, order: isText || ascendingFirst.includes(key) ? 'asc' : 'desc' }
  }

  return { sort, sortBy, sorted }
}
