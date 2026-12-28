import type { Club, Competition } from '@eleven/shared-types'
import { continentOf } from './countries'

/** With most of the clubs of a single continent, a guest from outside does not change the title. */
const MAIN_CONTINENT_SHARE = 0.8

/** Cups between countries say if they are of a continent, which only their clubs can tell. */
export function withTitleType(clubs: Club[]): <T extends Competition>(competition: T) => T {
  const countries = new Map(clubs.map(({ id, countryCode }) => [id, countryCode]))
  return (competition) => {
    const { type, country, clubIds, rules } = competition
    if (type !== 'cup' || country || rules.titleType) return competition
    const counts = new Map<string, number>()
    for (const id of clubIds) {
      const continent = continentOf(countries.get(id)) ?? ''
      counts.set(continent, (counts.get(continent) ?? 0) + 1)
    }
    const isContinental = Math.max(0, ...counts.values()) >= clubIds.length * MAIN_CONTINENT_SHARE
    const titleType = isContinental ? 'continental' : 'intercontinental'
    return { ...competition, rules: { ...rules, titleType } }
  }
}
