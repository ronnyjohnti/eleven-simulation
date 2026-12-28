import type { Club, Standing } from '@eleven/shared-types'

const MIN_REPUTATION = 15
const MAX_REPUTATION = 97
/** The most that a season above or below the expected changes a club. */
const MAX_CHANGE = 2
const CHANGE_FOR_THE_WHOLE_TABLE = 4
const CHAMPION = 0.5
const PROMOTED = 1
const RELEGATED = -1.5

export function withReputationChange(club: Club, change: number): Club {
  const reputation = Math.min(MAX_REPUTATION, Math.max(MIN_REPUTATION, club.reputation + change))
  return { ...club, reputation: Math.round(reputation * 10) / 10 }
}

/**
 * How much the final table changes the name of each club: each one is compared with the place that
 * its reputation promised, so a big club has to win to stay where it is.
 */
export function leagueReputationChanges(
  table: Standing[],
  clubs: Map<string, Club>,
  promotedIds: string[] = [],
  relegatedIds: string[] = [],
): Map<string, number> {
  const known = table.flatMap(({ clubId }) => clubs.get(clubId) ?? [])
  const expected = [...known]
    .sort((a, b) => b.reputation - a.reputation || a.id.localeCompare(b.id))
    .map(({ id }) => id)
  return new Map(
    known.map(({ id }, index) => {
      const share = (expected.indexOf(id) - index) / Math.max(1, known.length)
      const change = Math.max(
        -MAX_CHANGE,
        Math.min(MAX_CHANGE, share * CHANGE_FOR_THE_WHOLE_TABLE),
      )
      return [
        id,
        change +
          (index === 0 ? CHAMPION : 0) +
          (promotedIds.includes(id) ? PROMOTED : 0) +
          (relegatedIds.includes(id) ? RELEGATED : 0),
      ]
    }),
  )
}
