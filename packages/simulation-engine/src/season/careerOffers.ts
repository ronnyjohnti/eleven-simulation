import type { Club, LocalizedText } from '@eleven/shared-types'
import { SeededRandom } from '../utils/rng'
import { localized } from '../utils/localized'

export interface ManagerJobOffer {
  clubId: string
  clubName: string
  reputation: number
  budget: number
  reason: LocalizedText
}

/**
 * Generates up to 3 club job offers compatible with the manager's current reputation.
 */
export function generateManagerJobOffers(
  currentClubId: string,
  managerReputation: number,
  clubs: Club[],
  seed: number,
): ManagerJobOffer[] {
  const rng = new SeededRandom(seed)
  const candidates = clubs
    .filter(
      (c) =>
        c.id !== currentClubId &&
        c.reputation <= managerReputation + 12 &&
        c.reputation >= Math.max(30, managerReputation - 20),
    )
    .sort((a, b) => Math.abs(b.reputation - managerReputation) - Math.abs(a.reputation - managerReputation))

  const pool = [...candidates]
  const offers: ManagerJobOffer[] = []
  while (pool.length > 0 && offers.length < 3) {
    const idx = Math.floor(rng.next() * pool.length)
    const picked = pool.splice(idx, 1)[0]
    if (!picked) break
    offers.push({
      clubId: picked.id,
      clubName: picked.name,
      reputation: picked.reputation,
      budget: picked.finances.transferBudget,
      reason:
        picked.reputation > managerReputation
          ? localized('history.jobReasons.ambitious')
          : localized('history.jobReasons.experienced'),
    })
  }
  return offers
}
