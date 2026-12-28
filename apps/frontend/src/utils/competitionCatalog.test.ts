import { describe, expect, it } from 'vitest'
import type { Club, CupDefinition, CupEntry } from '@eleven/shared-types'
import type { DatabaseLeagueDefinition } from '@eleven/database-schema'
import { competitionCatalog, filterCatalog, noFilters } from './competitionCatalog'

const leagues = [
  { id: 'bra-2', name: 'Série B', country: 'BRA', tier: 2 },
  { id: 'bra-1', name: 'Série A', country: 'BRA', tier: 1 },
  { id: 'eng-1', name: 'Premier', country: 'ENG', tier: 1 },
] as DatabaseLeagueDefinition[]
const clubs = ['BRA', 'BRA', 'ENG', 'ENG', 'ARG', 'NZ'].map(
  (countryCode, i) =>
    ({
      id: `c${i}`,
      countryCode,
      competitionId: { BRA: 'bra-1', ENG: 'eng-1' }[countryCode] ?? '',
    }) as unknown as Club,
)
const cup = (id: string, entries: CupEntry[], extra: Partial<CupDefinition> = {}) =>
  ({ id, name: id, country: '', phases: [{ weeks: [0], entries }], ...extra }) as CupDefinition

const cups = [
  cup('Copa São Jorge', [{ from: 'league', leagueId: 'bra-1' }], { country: 'BRA' }),
  cup('Americas', [
    { from: 'league', leagueId: 'bra-1', places: [1, 1] },
    { from: 'clubs', clubIds: ['c4'] },
  ]),
  // Only the cups they come from say where these are from
  cup('Super', [
    { from: 'cup', cupId: 'Americas' },
    { from: 'cup', cupId: 'Super' },
  ]),
  cup('Worlds', [
    { from: 'cup', cupId: 'Americas' },
    { from: 'clubs', clubIds: ['c5'] },
  ]),
]
const items = competitionCatalog(leagues, cups, clubs)
const find = (filters: Partial<ReturnType<typeof noFilters>>) =>
  filterCatalog(items, { ...noFilters(), ...filters }).map(({ name }) => name)

describe('list of competitions of the editor', () => {
  it('goes from the world to the countries, with the divisions in order', () => {
    expect(items.map(({ name }) => name)).toEqual([
      'Worlds',
      'Americas',
      'Super',
      'Série A',
      'Série B',
      'Copa São Jorge',
      'Premier',
    ])
  })

  it('finds the continent of a cup by who enters it', () => {
    expect(find({ scope: 'continental' })).toEqual(['Americas', 'Super'])
    expect(find({ scope: 'world' })).toEqual(['Worlds'])
    expect(find({ continent: 'southAmerica', type: 'cup' })).toEqual([
      'Americas',
      'Super',
      'Copa São Jorge',
    ])
    expect(find({ continent: 'europe' })).toEqual(['Premier'])
  })

  it('combines the filters and ignores accents in the search', () => {
    expect(find({ search: 'sao' })).toEqual(['Copa São Jorge'])
    expect(find({ country: 'BRA', dispute: 'roundRobin' })).toEqual(['Série A', 'Série B'])
    expect(find({ country: 'ENG', type: 'cup' })).toEqual([])
  })

  it('shows what a career could not play', () => {
    expect(find({ onlyProblems: true, type: 'league' })).toEqual(['Série B'])
  })
})
