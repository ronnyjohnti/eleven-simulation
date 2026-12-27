import type { Player, PositionCode } from '@eleven/shared-types'
import { getPlayerForm } from '../match/form'
import { calculateAbility, getMainPosition } from '../match/strength'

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

/**
 * What the market pays for each position at the same ability: goals cost more than anything else,
 * and few clubs need a goalkeeper.
 */
const POSITION_PRICE: Record<PositionCode, number> = {
  GK: 0.6,
  CB: 0.85,
  LB: 0.95,
  RB: 0.95,
  LWB: 0.95,
  RWB: 0.95,
  CDM: 0.85,
  CM: 1,
  LM: 1.05,
  RM: 1.05,
  CAM: 1.15,
  LW: 1.35,
  RW: 1.35,
  CF: 1.45,
  ST: 1.45,
}

function roundToThreeDigits(value: number): number {
  const step = 10 ** Math.max(0, Math.floor(Math.log10(value)) - 2)
  return Math.round(value / step) * step
}

/**
 * Market value from ability, position, age, potential and what the player did in recent matches.
 * It is the only source of `player.value`, which screens show and clubs negotiate by.
 */
export function calculateMarketValue(player: Player): number {
  const ability = calculateAbility(player)
  const base =
    REFERENCE_VALUE *
    POSITION_PRICE[getMainPosition(player)] *
    2 ** ((ability - REFERENCE_ABILITY) / ABILITY_TO_DOUBLE)
  const ageFactor = Math.max(
    MIN_AGE_FACTOR,
    1 - Math.max(0, player.age - PRIME_AGE_END) * YEARLY_DECLINE,
  )
  const growth = Math.min(MAX_COUNTED_GROWTH, Math.max(0, player.hidden.potential - ability))
  const yearsLeft = Math.min(YEARS_OF_DEVELOPMENT, Math.max(0, DEVELOPMENT_AGE_END - player.age))
  const potentialFactor = 1 + (growth / MAX_COUNTED_GROWTH) * (yearsLeft / YEARS_OF_DEVELOPMENT)
  const { valueFactor } = getPlayerForm(player)
  return Math.max(MIN_VALUE, roundToThreeDigits(base * ageFactor * potentialFactor * valueFactor))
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
