import type { Club, CupDefinition, CupEntry } from '@eleven/shared-types'
import type { DatabaseLeagueDefinition } from '@eleven/database-schema'
import { phaseKind } from '@eleven/simulation-engine'
import { searchable } from './careers'
import { continentOf, type Continent } from './countries'
import { cupStatus, leagueClubIds, type CupStatus } from './cupStatus'

export const DISPUTES = ['roundRobin', 'knockout', 'groups', 'singleTable'] as const
/** How the champion is decided, from the point of view of who looks for a competition. */
export type Dispute = (typeof DISPUTES)[number]

export const SCOPES = ['national', 'continental', 'world'] as const
export type Scope = (typeof SCOPES)[number]

export interface CatalogItem {
  id: string
  name: string
  type: 'league' | 'cup'
  /** Empty in the ones with clubs of several countries. */
  country: string
  scope: Scope
  continent: Continent | null
  dispute: Dispute
  /** Division, in the leagues. */
  tier: number | null
  clubs: number
  phases: number
  status: CupStatus
}

export interface CatalogFilters {
  search: string
  type: CatalogItem['type'] | ''
  scope: Scope | ''
  continent: Continent | ''
  country: string
  dispute: Dispute | ''
  onlyProblems: boolean
}

export const noFilters = (): CatalogFilters => ({
  search: '',
  type: '',
  scope: '',
  continent: '',
  country: '',
  dispute: '',
  onlyProblems: false,
})

function disputeOf({ phases }: CupDefinition): Dispute {
  const kinds = phases.map(phaseKind)
  if (kinds.includes('groups')) return 'groups'
  return kinds.includes('swiss') ? 'singleTable' : 'knockout'
}

/** Continents of the clubs of a cup, following the other cups from which they come. */
function continentsOf(
  cup: CupDefinition,
  countryOfLeague: Map<string, string>,
  countryOfClub: Map<string, string>,
  cups: Map<string, CupDefinition>,
  seen = new Set<string>(),
): Set<Continent> {
  const found = new Set<Continent>()
  if (seen.has(cup.id)) return found
  seen.add(cup.id)
  const add = (country: string | undefined) => {
    const continent = continentOf(country)
    if (continent) found.add(continent)
  }
  const visit = (entry: CupEntry) => {
    if ('leagueId' in entry && entry.leagueId) add(countryOfLeague.get(entry.leagueId))
    if ('clubIds' in entry) entry.clubIds?.forEach((id) => add(countryOfClub.get(id)))
    if (!('cupId' in entry)) return
    const source = cups.get(entry.cupId)
    if (source?.country) add(source.country)
    else if (source) {
      continentsOf(source, countryOfLeague, countryOfClub, cups, seen).forEach((item) =>
        found.add(item),
      )
    }
  }
  for (const { entries = [] } of cup.phases) entries.forEach(visit)
  return found
}

/** Leagues and cups of a base in one list, by scope, country and division. */
export function competitionCatalog(
  leagues: DatabaseLeagueDefinition[],
  cups: CupDefinition[],
  clubs: Club[],
): CatalogItem[] {
  const countryOfLeague = new Map(leagues.map(({ id, country }) => [id, country]))
  const countryOfClub = new Map(clubs.map(({ id, countryCode }) => [id, countryCode ?? '']))
  const cupsById = new Map(cups.map((cup) => [cup.id, cup]))

  const items: CatalogItem[] = [
    ...leagues.map((league): CatalogItem => {
      const count = leagueClubIds(leagues, clubs, league.id).length
      return {
        id: league.id,
        name: league.name,
        type: 'league',
        country: league.country,
        scope: 'national',
        continent: continentOf(league.country) ?? null,
        dispute: 'roundRobin',
        tier: league.tier,
        clubs: count,
        phases: 0,
        status: { key: 'problems.leagueClubs', params: { clubs: count }, isReady: count >= 2 },
      }
    }),
    ...cups.map((cup): CatalogItem => {
      const status = cupStatus(cup, leagues, clubs)
      const continents = cup.country
        ? [continentOf(cup.country)]
        : [...continentsOf(cup, countryOfLeague, countryOfClub, cupsById)]
      const [continent = null] = continents
      const scope = cup.country ? 'national' : continents.length === 1 ? 'continental' : 'world'
      return {
        id: cup.id,
        name: cup.name,
        type: 'cup',
        country: cup.country,
        scope,
        continent: scope === 'world' ? null : continent,
        dispute: disputeOf(cup),
        tier: null,
        clubs: Number(status.isReady ? status.params['clubs'] : 0),
        phases: cup.phases.length,
        status,
      }
    }),
  ]
  return items.sort(
    (a, b) =>
      SCOPES.indexOf(b.scope) - SCOPES.indexOf(a.scope) ||
      a.country.localeCompare(b.country) ||
      (a.tier ?? Infinity) - (b.tier ?? Infinity) ||
      a.name.localeCompare(b.name),
  )
}

export function filterCatalog(items: CatalogItem[], filters: CatalogFilters): CatalogItem[] {
  const term = searchable(filters.search.trim())
  return items.filter(
    (item) =>
      (!term || searchable(`${item.name} ${item.id}`).includes(term)) &&
      (['type', 'scope', 'continent', 'country', 'dispute'] as const).every(
        (key) => !filters[key] || item[key] === filters[key],
      ) &&
      (!filters.onlyProblems || !item.status.isReady),
  )
}
