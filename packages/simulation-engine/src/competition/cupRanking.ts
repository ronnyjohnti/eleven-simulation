import type { Competition, Match } from '@eleven/shared-types'

const POINTS_FOR_WIN = 2
const POINTS_FOR_DRAW = 1
/** For every match played, which rewards who goes further. */
const POINTS_FOR_MATCH = 1

/** Champions of some editions of a cup, the latest first, and the others by what they did in them. */
export function rankCampaigns(
  editions: Competition[],
  matches: Match[],
): { champions: string[]; others: string[] } {
  const champions = [...new Set(editions.flatMap(({ championId }) => championId ?? []))]
  const points = new Map<string, number>()
  const add = (id: string, amount: number) => points.set(id, (points.get(id) ?? 0) + amount)
  for (const { homeClubId, awayClubId, result } of matches) {
    if (!result) continue
    const balance = result.homeGoals - result.awayGoals
    for (const [id, goals] of [
      [homeClubId, balance],
      [awayClubId, -balance],
    ] as const) {
      add(id, POINTS_FOR_MATCH + (goals > 0 ? POINTS_FOR_WIN : goals === 0 ? POINTS_FOR_DRAW : 0))
    }
  }
  const others = [...points]
    .filter(([id]) => !champions.includes(id))
    .sort(([a, x], [b, y]) => y - x || a.localeCompare(b))
    .map(([id]) => id)
  return { champions, others }
}
