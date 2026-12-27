import type { SeededRandom } from '../utils/rng'

/** Capital of each Brazilian state: latitude and longitude. */
const STATE_POSITIONS: Record<string, [number, number]> = {
  AC: [-9.97, -67.81], AL: [-9.67, -35.74], AM: [-3.12, -60.02], AP: [0.03, -51.07],
  BA: [-12.97, -38.5], CE: [-3.73, -38.52], DF: [-15.79, -47.88], ES: [-20.32, -40.34],
  GO: [-16.69, -49.25], MA: [-2.53, -44.3], MG: [-19.92, -43.94], MS: [-20.45, -54.62],
  MT: [-15.6, -56.1], PA: [-1.46, -48.5], PB: [-7.12, -34.86], PE: [-8.05, -34.88],
  PI: [-5.09, -42.8], PR: [-25.43, -49.27], RJ: [-22.91, -43.17], RN: [-5.79, -35.21],
  RO: [-8.76, -63.9], RR: [2.82, -60.67], RS: [-30.03, -51.23], SC: [-27.6, -48.55],
  SE: [-10.95, -37.07], SP: [-23.55, -46.63], TO: [-10.18, -48.33],
}

/** The draw prefers opponents up to this far, in a straight line. */
const NEARBY_KM = 800
const EARTH_RADIUS_KM = 6371
/** A club chooses among at least these, however isolated it is. */
const MIN_CANDIDATES = 3

export type StateOf = (clubId: string) => string | undefined

export function stateDistance(a: string | undefined, b: string | undefined): number {
  const from = a ? STATE_POSITIONS[a] : undefined
  const to = b ? STATE_POSITIONS[b] : undefined
  if (!from || !to) return 0
  const rad = (degrees: number) => (degrees * Math.PI) / 180
  const h =
    Math.sin(rad(to[0] - from[0]) / 2) ** 2 +
    Math.cos(rad(from[0])) * Math.cos(rad(to[0])) * Math.sin(rad(to[1] - from[1]) / 2) ** 2
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h))
}

/** Pairs near clubs, the most isolated ones first so that they are not left with far opponents. */
export function pairByRegion(
  clubIds: string[],
  rng: SeededRandom,
  stateOf: StateOf,
  avoidSameState: boolean,
): string[] {
  let left = rng.shuffle(clubIds)
  const paired: string[] = []
  const distance = (a: string, b: string) => stateDistance(stateOf(a), stateOf(b))
  const isSameState = (a: string, b: string) =>
    stateOf(a) !== undefined && stateOf(a) === stateOf(b)

  const opponentsOf = (club: string) => {
    const others = left.filter((id) => id !== club)
    const allowed = avoidSameState ? others.filter((id) => !isSameState(club, id)) : others
    const sorted = (allowed.length > 0 ? allowed : others).sort(
      (a, b) => distance(club, a) - distance(club, b),
    )
    return { sorted, nearby: sorted.filter((id) => distance(club, id) <= NEARBY_KM).length }
  }

  while (left.length > 1) {
    const [next] = left
      .map((club) => ({ club, ...opponentsOf(club) }))
      .sort((a, b) => a.nearby - b.nearby)
    const { club, sorted, nearby } = next!
    const candidates = sorted.slice(0, Math.max(nearby, MIN_CANDIDATES))
    const opponent = candidates[rng.nextInt(0, candidates.length - 1)]!
    paired.push(...(rng.next() < 0.5 ? [club, opponent] : [opponent, club]))
    left = left.filter((id) => id !== club && id !== opponent)
  }
  return paired
}

/**
 * Pairs the best campaign with the worst one, avoiding clubs that were in the same group. The
 * better club comes second in each pair.
 */
export function pairBySeed(
  rankedIds: string[],
  groupOf: (clubId: string) => number | undefined,
): string[] {
  const left = [...rankedIds]
  const paired: string[] = []
  while (left.length > 1) {
    const best = left.shift()!
    const group = groupOf(best)
    const others = left.filter((id) => group === undefined || groupOf(id) !== group)
    const worst = (others.at(-1) ?? left.at(-1))!
    left.splice(left.indexOf(worst), 1)
    paired.push(worst, best)
  }
  return paired
}
