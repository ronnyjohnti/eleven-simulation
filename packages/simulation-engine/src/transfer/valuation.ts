import type { Player } from '@eleven/shared-types'
import { calculateEffectiveStrength } from '../match/strength'
import type { TacticalModifiers } from '../match/tactics'

/** Worth of a player of the reference ability in his prime. */
const REFERENCE_VALUE = 2_000_000
const REFERENCE_ABILITY = 60
/** How many points of ability double the value. */
const ABILITY_TO_DOUBLE = 6.5
const MIN_VALUE = 10_000

const PRIME_AGE_END = 28
const YEARLY_DECLINE = 0.12
const MIN_AGE_FACTOR = 0.15

const DEVELOPMENT_AGE_END = 24
const YEARS_OF_DEVELOPMENT = 7
/** Room to grow above this many points no longer raises the value. */
const MAX_COUNTED_GROWTH = 30

const NO_TACTICS: TacticalModifiers = {
  possessionBonus: 1,
  attackBonus: 1,
  defenseBonus: 1,
  counterAttackProbability: 0,
  pressingIntensity: 0,
  fatigueRate: 1,
}

/** What the player offers in his own position when fully fit, as the match simulator sees it. */
function positionAbility(player: Player): number {
  const best = [...player.positions].sort((a, b) => b.familiarity - a.familiarity)[0]
  const code = best?.code ?? 'CM'
  return calculateEffectiveStrength(
    { ...player, fitness: 100, morale: 100, positions: [{ code, familiarity: 100 }] },
    code,
    NO_TACTICS,
  ).overall
}

function roundToThreeDigits(value: number): number {
  const step = 10 ** Math.max(0, Math.floor(Math.log10(value)) - 2)
  return Math.round(value / step) * step
}

/**
 * Market value from ability in the player's position, age and potential.
 * It is the only source of `player.value`, which screens show and clubs negotiate by.
 */
export function calculateMarketValue(player: Player): number {
  const ability = positionAbility(player)
  const base = REFERENCE_VALUE * 2 ** ((ability - REFERENCE_ABILITY) / ABILITY_TO_DOUBLE)
  const ageFactor = Math.max(
    MIN_AGE_FACTOR,
    1 - Math.max(0, player.age - PRIME_AGE_END) * YEARLY_DECLINE,
  )
  const growth = Math.min(MAX_COUNTED_GROWTH, Math.max(0, player.hidden.potential - ability))
  const yearsLeft = Math.min(YEARS_OF_DEVELOPMENT, Math.max(0, DEVELOPMENT_AGE_END - player.age))
  const potentialFactor = 1 + (growth / MAX_COUNTED_GROWTH) * (yearsLeft / YEARS_OF_DEVELOPMENT)
  return Math.max(MIN_VALUE, roundToThreeDigits(base * ageFactor * potentialFactor))
}

/**
 * Returns the same object when the value is already up to date. Players of imported databases
 * may come without what the calculation needs, and those keep the value they brought.
 */
export function withMarketValue<T extends Player>(player: T): T {
  const { attributes, hidden, positions } = player as Partial<Player>
  if (!attributes || !hidden || !positions) return player
  const value = calculateMarketValue(player)
  return value === player.value || !Number.isFinite(value) ? player : { ...player, value }
}
