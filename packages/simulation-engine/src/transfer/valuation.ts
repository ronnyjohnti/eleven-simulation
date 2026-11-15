import type { Player } from '@eleven/shared-types'

// STUB: minimal market value calculation. Full T-070 formula deferred.

/**
 * Deterministic market value based on visible attributes, age, potential, position.
 * No side effects; pure function.
 */
export function calculateMarketValue(player: Player, clubReputation?: number): number {
  const attrs = player.attributes
  const avg =
    (attrs.finishing + attrs.passing + attrs.defending + attrs.speed + attrs.physical + attrs.technique) / 6
  const potentialBonus = (player.hidden.potential - 50) * 20000
  const ageFactor = player.age < 23 ? 1.3 : player.age > 30 ? 0.7 : player.age > 27 ? 0.85 : 1.0
  const repFactor = clubReputation !== undefined ? 0.8 + (clubReputation / 100) * 0.4 : 1.0
  const base = avg * 50000 + potentialBonus
  const value = Math.round(base * ageFactor * repFactor)
  return Math.max(10000, value)
}
