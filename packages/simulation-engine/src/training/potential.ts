import type { Player } from '@eleven/shared-types'
import { calculateAbility, getMainPosition } from '../match/strength'
import { hashSeed } from '../transfer/dates'
import { withMarketValue } from '../transfer/valuation'
import { SeededRandom } from '../utils/rng'

/** Points that a player of ordinary talent still gains, by age. */
const USUAL_GROWTH: [age: number, points: number][] = [
  [16, 15],
  [18, 12],
  [20, 8.5],
  [22, 5.5],
  [24, 3.5],
  [27, 2.2],
  [30, 1.8],
  [35, 1],
]
/** Ability of an ordinary professional squad member, by age. */
const USUAL_ABILITY: [age: number, points: number][] = [
  [16, 42],
  [18, 46],
  [20, 50],
  [22, 54],
  [25, 58],
  [30, 60],
]
/** Points above the usual ability of his age that make a player a clear prodigy. */
const PRODIGY_LEAD = 15
/** Goalkeepers mature later. */
const KEEPER_YEARS = 3
const MAX_POTENTIAL = 99
/** Above this ability each point is harder to gain, or the best would get better every year. */
const HARD_ABILITY = 68
const HARD_GROWTH = 0.5

function interpolate(table: [number, number][], age: number): number {
  const next = table.findIndex(([at]) => at >= age)
  if (next === 0) return table[0]![1]
  if (next < 0) return table.at(-1)![1]
  const [fromAge, from] = table[next - 1]!
  const [toAge, to] = table[next]!
  return from + ((age - fromAge) / (toAge - fromAge)) * (to - from)
}

/** What a growth is worth when the points above the hard limit count for less. */
export function temperedPotential(ability: number, potential: number): number {
  if (potential <= HARD_ABILITY) return potential
  const start = Math.max(ability, HARD_ABILITY)
  return potential <= start ? potential : start + (potential - start) * HARD_GROWTH
}

/**
 * The player's own ceiling, always the same for the same player. Most grow a little, and few have
 * the talent of a star; who already stands out for his age tends to have more left.
 */
export function rollPotential(player: Player): number {
  const ability = calculateAbility(player)
  const age = getMainPosition(player) === 'GK' ? player.age - KEEPER_YEARS : player.age
  const rng = new SeededRandom(hashSeed(`potential:${player.id}`))
  const talent = 0.2 + 2 * rng.next() ** 2.2
  const lead = (ability - interpolate(USUAL_ABILITY, age)) / PRODIGY_LEAD
  const precocity = 1 + 0.4 * Math.max(-1, Math.min(1, lead))
  const growth = interpolate(USUAL_GROWTH, age) * talent * precocity
  return Math.min(MAX_POTENTIAL, Math.round(temperedPotential(ability, ability + growth)))
}

/** Players of the bundled databases carry the reputation of their club as potential. */
function hasPlaceholderPotential(player: Player): boolean {
  return /^(fm_|p_\d)/.test(player.id) || player.hidden.potential > MAX_POTENTIAL
}

/** Gives a potential of his own to who came from a database without one, and only once. */
export function withIndividualPotential<T extends Player>(player: T): T {
  const { attributes, hidden, positions } = player as Partial<Player>
  if (!attributes || !hidden || !positions) return player
  if (hidden.individualPotential || !hasPlaceholderPotential(player)) return player
  return withMarketValue({
    ...player,
    hidden: { ...hidden, potential: rollPotential(player), individualPotential: true },
  })
}
