export interface TransferWindow {
  start: string // ISO date
  end: string // ISO date
}

export interface CompetitionRules {
  teamCount: number
  foreignPlayerLimit: number | null
  transferWindows: TransferWindow[]
  promotionSpots: number
  relegationSpots: number
  pointsForWin: number
}

export interface Round {
  number: number
  matchIds: string[]
}

export interface Standing {
  clubId: string
  played: number
  won: number
  drawn: number
  lost: number
  goalsFor: number
  goalsAgainst: number
  points: number
}

export interface Competition {
  id: string
  name: string
  type: 'league' | 'cup' | 'continental'
  gender: 'male' | 'female'
  country?: string
  tier?: number
  championId?: string
  rules: CompetitionRules
  seasonId: string
  clubIds: string[]
  rounds: Round[]
  standings?: Standing[]
}
