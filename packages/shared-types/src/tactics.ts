import type { PositionCode } from './player'

export type Formation = '4-4-2' | '4-3-3' | '3-5-2' | '5-4-1'
export type TacticalStyle = 'offensive' | 'balanced' | 'defensive'
export const TACTICAL_ZONE_COUNT = 26
export const GOALKEEPER_ZONE_SLOT = TACTICAL_ZONE_COUNT - 1
export const TACTICAL_ZONE_LAYOUT_VERSION = 3

export type TacticalInstruction =
  | 'high_press'
  | 'long_ball'
  | 'possession'
  | 'counter_attack'
  | 'high_defensive_line'
  | 'low_defensive_line'

export interface LineupEntry {
  playerId: string
  position: string // PositionCode
  slot?: number
}

export interface TacticalSetup {
  formation: Formation
  style: TacticalStyle
  instructions: TacticalInstruction[]
  lineup: LineupEntry[]
  lineupCleared?: boolean
  slotPositions?: Record<number, PositionCode>
  zoneLayoutVersion?: 2 | 3
  substitutes: string[]
}

// Aliases for contexts
export type MatchTactics = TacticalSetup
export type TacticalProfile = TacticalSetup
