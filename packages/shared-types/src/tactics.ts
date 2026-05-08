export type Formation = '4-4-2' | '4-3-3' | '3-5-2' | '5-4-1'
export type TacticalStyle = 'offensive' | 'balanced' | 'defensive'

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
}

export interface TacticalSetup {
  formation: Formation
  style: TacticalStyle
  instructions: TacticalInstruction[]
  lineup: LineupEntry[]
  substitutes: string[]
}

// Aliases for contexts
export type MatchTactics = TacticalSetup
export type TacticalProfile = TacticalSetup
