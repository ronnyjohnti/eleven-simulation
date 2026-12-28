import type { Player, PositionCode } from './player'

export type Formation = string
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
  playerId?: string
  player?: Player
  position: PositionCode | string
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
  substitutes: (Player | string)[]
  computerStyle?: TacticalStyle // Time do computador: o estilo a que volta quando o placar deixa
  players?: Player[]
}

// Aliases for contexts
export type MatchTactics = TacticalSetup
export type TacticalProfile = TacticalSetup
