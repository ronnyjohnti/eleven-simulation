import type { Competition } from '@eleven/shared-types'

const SEASON_SUFFIX = /_s\d+$/

/** Stable identity of a competition across seasons (`br-serie-a_s2027` -> `br-serie-a`). */
export function baseCompetitionId(competitionId: string): string {
  return competitionId.replace(SEASON_SUFFIX, '')
}

/** Identifier of a competition's edition in a given season. */
export function seasonCompetitionId(competitionId: string, year: number): string {
  return `${baseCompetitionId(competitionId)}_s${year}`
}

/**
 * Saves keep every past edition of each competition. Returns only the latest edition of
 * each one, preserving the original order.
 */
export function currentSeasonCompetitions(competitions: Competition[]): Competition[] {
  const latest = new Map<string, Competition>()
  for (const competition of competitions) {
    const baseId = baseCompetitionId(competition.id)
    const known = latest.get(baseId)
    if (!known || competition.seasonId.localeCompare(known.seasonId) > 0) {
      latest.set(baseId, competition)
    }
  }
  return [...latest.values()]
}
