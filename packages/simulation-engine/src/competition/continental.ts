import type { Competition } from '@eleven/shared-types'

const DEFAULT_SPOTS = 6
const MAX_LEAGUE_SHARE = 1 / 3

/** Places that qualify for a continental tournament. Databases that do not say it use a default. */
export function getContinentalSpots(competition: Competition): number {
  if (competition.type !== 'league') return 0
  const { continentalSpots, promotionSpots } = competition.rules
  if (continentalSpots !== undefined) return continentalSpots
  const tier = competition.tier ?? (promotionSpots > 0 ? 2 : 1)
  if (tier > 1) return 0
  return Math.min(DEFAULT_SPOTS, Math.floor(competition.clubIds.length * MAX_LEAGUE_SHARE))
}
