import { searchable } from './careers'

/** An item with the texts that find it ready to be compared. */
export interface SearchEntry<Item> {
  item: Item
  name: string
  words: string[]
  /** Between items that match as well, the one that weighs more comes first. */
  weight: number
}

export const MIN_SEARCH_LENGTH = 2
const NOT_WORD = /[^\p{L}\p{N}]+/u

export function searchEntry<Item>(
  item: Item,
  names: (string | undefined)[],
  weight: number,
): SearchEntry<Item> {
  const texts = [...new Set(names.flatMap((name) => (name ? searchable(name) : [])))]
  return {
    item,
    name: texts[0] ?? '',
    words: texts.flatMap((text) => text.split(NOT_WORD)).filter(Boolean),
    weight,
  }
}

/** Every word typed must begin a word of the item, in any order: "ped sil" finds Pedro Silva. */
export function searchEntries<Item>(
  entries: SearchEntry<Item>[],
  search: string,
  limit: number,
): Item[] {
  const term = searchable(search.trim())
  if (term.length < MIN_SEARCH_LENGTH) return []
  const typed = term.split(NOT_WORD).filter(Boolean)
  if (typed.length === 0) return []
  const rank = ({ name, words }: SearchEntry<Item>) =>
    name === term || words.includes(term) ? 0 : name.startsWith(term) ? 1 : 2
  return entries
    .filter(({ words }) => typed.every((part) => words.some((word) => word.startsWith(part))))
    .map((entry) => ({ entry, rank: rank(entry) }))
    .sort((a, b) => a.rank - b.rank || b.entry.weight - a.entry.weight)
    .slice(0, limit)
    .map(({ entry }) => entry.item)
}
