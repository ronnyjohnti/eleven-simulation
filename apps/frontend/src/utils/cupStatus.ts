import type { Club, CupDefinition } from '@eleven/shared-types'
import type { DatabaseLeagueDefinition } from '@eleven/database-schema'
import {
  clubsOutsideLeagues,
  countFreeClubs,
  cupPhaseSizes,
  findCupFormatProblem,
  groupMatchdays,
  isOfStates,
} from '@eleven/simulation-engine'

type EditorClub = Club & { competitionId?: string }

export interface CupStatus {
  /** Key inside `patchEditor.cups`. */
  key: string
  params: Record<string, string | number>
  isReady: boolean
}

export function leagueClubIds(
  leagues: DatabaseLeagueDefinition[],
  clubs: Club[],
  leagueId: string,
): string[] {
  if (!leagues.some(({ id }) => id === leagueId)) return []
  return (clubs as EditorClub[])
    .filter(({ competitionId }) => competitionId === leagueId)
    .map(({ id }) => id)
}

/** Says if a career can play the cup as it is defined, and otherwise what is missing. */
export function cupStatus(
  { phases, country, states, guestClubs = [] }: CupDefinition,
  leagues: DatabaseLeagueDefinition[],
  clubs: Club[],
): CupStatus {
  const idsOf = (leagueId: string) => leagueClubIds(leagues, clubs, leagueId)
  const sizeOf = (leagueId: string) => idsOf(leagueId).length
  const problem = (key: string, params: CupStatus['params']): CupStatus => ({
    key: `problems.${key}`,
    params,
    isReady: false,
  })

  const inDatabase = new Set(clubs.map(({ id }) => id))
  const guests = guestClubs.filter(({ id }) => !inDatabase.has(id))
  const known = new Set([...inDatabase, ...guests.map(({ id }) => id)])
  for (const [index, { entries = [] }] of phases.entries()) {
    for (const entry of entries) {
      const unknown =
        entry.from === 'clubs' ? entry.clubIds.filter((id) => !known.has(id)) : []
      if (unknown.length > 0) {
        return problem('unknownClubs', { phase: index + 1, clubs: unknown.join(', ') })
      }
      if (entry.from === 'cup') {
        // Someone must take the place when that cup has no champion
        const heirs = entry.leagueId
          ? idsOf(entry.leagueId)
          : (entry.clubIds ?? []).filter((id) => known.has(id))
        if (heirs.length === 0) return problem('championPlace', { phase: index + 1 })
      }
      if (entry.from === 'champions') {
        const named = (entry.clubIds ?? []).filter((id) => known.has(id)).length
        if (named < entry.clubs) {
          return problem('firstChampions', { phase: index + 1, clubs: entry.clubs })
        }
      }
      if (entry.from !== 'league') continue
      const [first, last] = entry.places ?? [1, 1]
      if (first < 1 || last < first || last > sizeOf(entry.leagueId)) {
        return problem('leaguePlaces', { phase: index + 1, clubs: sizeOf(entry.leagueId) })
      }
    }
  }

  const sizes = cupPhaseSizes(phases, sizeOf)
  const found = findCupFormatProblem(phases, sizeOf)
  if (found) {
    const phase = phases[found.phase - 1]
    const size = sizes[found.phase - 1] ?? 0
    const matchdays =
      phase?.kind === 'groups' ? groupMatchdays(phase, size) : Math.max(0, size - 1)
    const isTable = (phase?.kind ?? 'knockout') !== 'knockout'
    let key: string = found.problem
    if (phase?.kind === 'swiss' && key === 'matchdays') key = 'swissMatchdays'
    if (isTable && key === 'finalClubs') key = 'finalGroups'
    return problem(key, { phase: found.phase, clubs: size, matchdays })
  }

  const isEligible = (club: Club) => !country || club.countryCode === country
  const eligible = [...clubs.filter(isEligible), ...guests]
    .filter((club) => isOfStates(club, states))
    .map(({ id }) => id)
  const missing = clubsOutsideLeagues(phases) - countFreeClubs(phases, eligible, idsOf)
  if (missing > 0) return problem(states?.length ? 'missingInRegion' : 'missingClubs', { count: missing })

  const entering = phases.map(({ entries = [] }) => cupPhaseSizes([{ weeks: [], entries }], sizeOf)[0]!)
  return {
    key: 'ready',
    params: { clubs: entering.reduce((sum, count) => sum + count, 0), phases: phases.length },
    isReady: true,
  }
}
