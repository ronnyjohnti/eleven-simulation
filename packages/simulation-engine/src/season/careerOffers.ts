import type { Club, ManagerJobOffer } from '@eleven/shared-types'
import { SeededRandom } from '../utils/rng'
import { localized } from '../utils/localized'

/** How far above and below his own name a club looks for a manager. */
const ABOVE = 5
const BELOW = 15
/** A club is only worth leaving another for when it is at least this close in size. */
const MARGIN_TO_MOVE = 3

export interface JobOffersInput {
  currentClub: Club | undefined
  managerReputation: number
  clubs: Club[]
  seed: number
  count: number
  /** `better`: only clubs worth leaving the current one for. `any`: who is out of a job. */
  kind: 'better' | 'any'
}

/** Clubs that want the manager. Who has no job always hears from the closest ones. */
export function generateManagerJobOffers(input: JobOffersInput): ManagerJobOffer[] {
  const { currentClub, managerReputation, count } = input
  const rng = new SeededRandom(input.seed)
  const others = input.clubs.filter(({ id }) => id !== currentClub?.id)
  const lowest =
    input.kind === 'better' && currentClub
      ? Math.max(managerReputation - BELOW, currentClub.reputation - MARGIN_TO_MOVE)
      : managerReputation - BELOW
  const pool = others.filter(
    ({ reputation }) => reputation <= managerReputation + ABOVE && reputation >= lowest,
  )
  if (input.kind === 'any' && pool.length < count) {
    const rest = others
      .filter((club) => !pool.includes(club))
      .sort(
        (a, b) =>
          Math.abs(a.reputation - managerReputation) - Math.abs(b.reputation - managerReputation),
      )
    pool.push(...rest.slice(0, count - pool.length))
  }

  const offers: ManagerJobOffer[] = []
  while (pool.length > 0 && offers.length < count) {
    const [picked] = pool.splice(Math.floor(rng.next() * pool.length), 1)
    if (!picked) break
    offers.push({
      clubId: picked.id,
      clubName: picked.name,
      reputation: Math.round(picked.reputation),
      budget: picked.finances.transferBudget,
      reason:
        picked.reputation > managerReputation
          ? localized('history.jobReasons.ambitious')
          : localized('history.jobReasons.experienced'),
    })
  }
  return offers
}
