import { describe, expect, it } from 'vitest'
import { searchEntries, searchEntry } from './globalSearch'

const entries = [
  searchEntry('pedro', ['Pedro Silva'], 10),
  searchEntry('joao', ['João Pedro'], 50),
  searchEntry('palmeiras', ['Sociedade Esportiva Palmeiras', 'PAL'], 80),
  searchEntry('palermo', ['Palermo FC'], 60),
]
const find = (search: string) => searchEntries(entries, search, 5)

describe('global search', () => {
  it('finds by the beginning of any word, without accents and in any order', () => {
    expect(find('joao')).toEqual(['joao'])
    expect(find('SIL ped')).toEqual(['pedro'])
    expect(find('edro')).toEqual([])
    expect(searchEntries([searchEntry('a', ['Série A (Brasil)'], 0)], 'serie a br', 5)).toEqual(['a'])
  })

  it('puts the exact word first, then the most important', () => {
    expect(find('pal')).toEqual(['palmeiras', 'palermo'])
    expect(find('pedro')).toEqual(['joao', 'pedro'])
  })

  it('waits for two letters and respects the limit', () => {
    expect(find('p')).toEqual([])
    expect(find(' - ')).toEqual([])
    expect(searchEntries(entries, 'pal', 1)).toEqual(['palmeiras'])
  })
})
