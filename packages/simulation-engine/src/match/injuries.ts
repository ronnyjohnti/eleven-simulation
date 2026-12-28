import { hashSeed } from '../transfer/dates'
import { SeededRandom } from '../utils/rng'

/** How long an injury lasts, in matches of the club, and how often each kind happens. */
const INJURIES = [
  { chance: 0.4, min: 1, max: 2 },
  { chance: 0.34, min: 3, max: 5 },
  { chance: 0.19, min: 6, max: 12 },
  { chance: 0.07, min: 15, max: 35 },
]

/** Matches that are not played between two seasons, when who is hurt recovers. */
export const MATCHES_OF_THE_BREAK = 5

export function injuryLength(matchId: string, playerId: string): number {
  const rng = new SeededRandom(hashSeed(`${matchId}:${playerId}:injury`))
  let roll = rng.next()
  const kind = INJURIES.find(({ chance }) => (roll -= chance) < 0) ?? INJURIES[0]!
  return rng.nextInt(kind.min, kind.max)
}
