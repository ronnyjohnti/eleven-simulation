export type PositionCode =
  | 'GK'
  | 'CB'
  | 'LB'
  | 'RB'
  | 'LWB'
  | 'RWB'
  | 'CDM'
  | 'CM'
  | 'LM'
  | 'RM'
  | 'CAM'
  | 'LW'
  | 'RW'
  | 'CF'
  | 'ST'

export interface PlayerPosition {
  code: PositionCode
  familiarity: number // 0-100
}

export interface PlayerAttributes {
  finishing: number
  passing: number
  defending: number
  speed: number
  physical: number
  technique: number
  reflexes: number
}

export interface PlayerHidden {
  consistency: number
  bigGamePerformance: number
  potential: number
}

export interface PlayerHistoryEntry {
  seasonId: string
  clubId: string
  appearances: number
  goals: number
  assists: number
  averageRating: number
}

export interface Player {
  id: string
  name: string
  displayName?: string
  age: number
  gender: 'male' | 'female'
  nationality: string
  dominantFoot: 'left' | 'right' | 'both'
  positions: PlayerPosition[]
  shirtNumber?: number

  // Atributos visíveis (6-8 máximo)
  attributes: PlayerAttributes

  // Atributos ocultos
  hidden: PlayerHidden

  morale: number // 0-100
  fitness: number // 0-100
  injuryMatchesRemaining?: number
  suspensionMatchesRemaining?: number
  contractUntil: string // ISO date
  salary: number
  value: number
  clubId: string | null
  history: PlayerHistoryEntry[]
}
