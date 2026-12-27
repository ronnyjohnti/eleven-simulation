import type { Player } from '@eleven/shared-types'

/** Weekly wage, in euros, of a player worth the reference value. */
const REFERENCE_WAGE = 7_500
const REFERENCE_VALUE = 1_000_000
/** Wages rise more slowly than prices: a player worth ten times more earns about five times more. */
const WAGE_CURVE = 0.74
const MIN_WAGE = 300

const PRIME_AGE_END = 28
const YEARLY_DECLINE = 0.12
const MIN_AGE_FACTOR = 0.15

/** How much more, or less, each country pays for the same player. */
const COUNTRY_WAGES: Record<string, number> = {
  ENG: 1.7, SAU: 2, KSA: 2, ESP: 1.3, ITA: 1.3, FRA: 1.3, GER: 1.2, BRA: 1.2, ARG: 0.7,
}

/**
 * What the market pays a player by the week. Age lowers the price of a player much more than his
 * wage, so the wage follows the price he would have in his prime.
 */
export function fairWeeklyWage(
  player: Pick<Player, 'value' | 'age'>,
  countryCode?: string,
): number {
  const ageFactor = Math.max(
    MIN_AGE_FACTOR,
    1 - Math.max(0, player.age - PRIME_AGE_END) * YEARLY_DECLINE,
  )
  const primeValue = player.value / Math.sqrt(ageFactor)
  const level = COUNTRY_WAGES[countryCode ?? ''] ?? 1
  const wage = REFERENCE_WAGE * level * (primeValue / REFERENCE_VALUE) ** WAGE_CURVE
  return Math.max(MIN_WAGE, Math.round(wage / 10) * 10)
}
