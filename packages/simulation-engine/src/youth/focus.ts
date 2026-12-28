import type { Club } from '@eleven/shared-types'

const ORDINARY_FOCUS = 50
/** Youngsters a year, more or fewer, of the clubs at each end. */
const NEWCOMERS_RANGE = 1.5
const PRIME_AGE = 25
const TASTE_PER_YEAR = 0.4
const MAX_AGE_TASTE = 3

/** From -1, a club that wants players who are ready, to 1, one that lives off its youngsters. */
function youthLean(club: Club): number {
  // Clubs of imported databases may come incomplete
  const focus = (club as Partial<Club>).aiProfile?.youthFocus ?? ORDINARY_FOCUS
  return Math.max(-1, Math.min(1, (focus - ORDINARY_FOCUS) / ORDINARY_FOCUS))
}

export const extraNewcomers = (club: Club): number =>
  Math.round(youthLean(club) * NEWCOMERS_RANGE)

/** What the age and the promise of a player are worth to a club that looks for one. */
export function valueOfFuture(club: Club, age: number, promise: number): number {
  const lean = youthLean(club)
  const youth = Math.max(-MAX_AGE_TASTE, Math.min(MAX_AGE_TASTE, (PRIME_AGE - age) * TASTE_PER_YEAR))
  return promise * (1 + lean) + youth * lean
}
