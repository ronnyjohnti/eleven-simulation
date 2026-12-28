import type { Player, PositionCode } from '@eleven/shared-types'
import { calculateAbility } from '@eleven/simulation-engine'

const POSITION_RANK: Record<PositionCode, number> = {
  GK: 0,
  CB: 1,
  LB: 2,
  RB: 3,
  LWB: 4,
  RWB: 5,
  CDM: 6,
  CM: 7,
  RM: 8,
  LM: 9,
  CAM: 10,
  RW: 11,
  LW: 12,
  ST: 13,
  CF: 14,
}

export function primaryPosition(player: Player): PositionCode {
  if (!player) return 'CM'
  if (player.positions && player.positions.length > 0) {
    const sorted = [...player.positions].sort((a, b) => (b.familiarity ?? 0) - (a.familiarity ?? 0))
    if (sorted[0]?.code) return sorted[0].code
  }
  // Imported databases may still carry a single raw `position` string.
  const legacyPosition = (player as Player & { position?: unknown }).position
  if (legacyPosition) {
    const raw = String(legacyPosition).split(/[/,]/)[0]?.trim()
    return (raw as PositionCode) || 'CM'
  }
  return 'CM'
}

/** All the positions, from the goal to the attack. */
export const POSITIONS = Object.keys(POSITION_RANK) as PositionCode[]

/**
 * How good the player is at his own position, which is what the match looks at: a striker is not
 * worse for defending badly, nor a defender for not scoring.
 */
export function calculatePlayerOverall(player: Player): number {
  return Math.round(calculateAbility(player))
}

export function positionSortRank(player: Player): number {
  const position = primaryPosition(player)
  return positionRank(position)
}

export function positionRank(position?: string): number {
  return position && position in POSITION_RANK
    ? POSITION_RANK[position as PositionCode]
    : Number.MAX_SAFE_INTEGER
}

export function comparePlayerPosition(a: Player, b: Player): number {
  return (
    positionRank(primaryPosition(a)) - positionRank(primaryPosition(b)) ||
    (primaryPosition(a) ?? '').localeCompare(primaryPosition(b) ?? '')
  )
}
