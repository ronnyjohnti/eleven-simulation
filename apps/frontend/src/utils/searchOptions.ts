import { searchable } from './careers'

export interface SearchOption {
  id: string
  name: string
}

const MAX_RESULTS = 60

/** Options whose name or id has the text, the ones that begin with it first. */
export function searchOptions<Option extends SearchOption>(
  options: Option[],
  search: string,
): Option[] {
  const term = searchable(search.trim())
  if (!term) return options.slice(0, MAX_RESULTS)
  const rank = ({ id, name }: Option) => {
    const texts = [searchable(name), searchable(id)]
    if (texts.includes(term)) return 0
    if (texts.some((text) => text.startsWith(term))) return 1
    return texts.some((text) => text.includes(term)) ? 2 : 3
  }
  return options
    .map((option) => ({ option, rank: rank(option) }))
    .filter((item) => item.rank < 3)
    .sort((a, b) => a.rank - b.rank)
    .slice(0, MAX_RESULTS)
    .map(({ option }) => option)
}
