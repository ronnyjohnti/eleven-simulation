import { searchable } from './careers'

export interface SearchOption {
  id: string
  name: string
  /** Other words that find it, such as the country of a club. */
  keywords?: string
}

const MAX_RESULTS = 60

/** Options whose name, id or keywords have the text, the ones that begin with it first. */
export function searchOptions<Option extends SearchOption>(
  options: Option[],
  search: string,
): Option[] {
  const term = searchable(search.trim())
  if (!term) return options.slice(0, MAX_RESULTS)
  const rank = ({ id, name, keywords }: Option) => {
    const texts = [searchable(name), searchable(id)]
    if (texts.includes(term)) return 0
    if (texts.some((text) => text.startsWith(term))) return 1
    if (texts.some((text) => text.includes(term))) return 2
    return keywords && searchable(keywords).includes(term) ? 3 : 4
  }
  return options
    .map((option) => ({ option, rank: rank(option) }))
    .filter((item) => item.rank < 4)
    .sort((a, b) => a.rank - b.rank)
    .slice(0, MAX_RESULTS)
    .map(({ option }) => option)
}
