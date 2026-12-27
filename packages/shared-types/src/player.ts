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
  individualPotential?: boolean // O potencial já foi calculado para o próprio jogador
}

export interface PlayerHistoryEntry {
  seasonId: string
  clubId: string
  appearances: number
  goals: number
  assists: number
  averageRating: number
}

export interface PlayerLoan {
  loanedFromClubId: string // Clube detentor dos direitos
  loanUntil: string // ISO date
  wageSharePercentage?: number // 0-100
}

/** Cartões e suspensão de um jogador em uma competição */
export interface PlayerDiscipline {
  yellowCards: number
  suspensionMatchesRemaining: number
}

/** Tipo de negócio em que o clube oferece o jogador */
export type PlayerListing = 'transfer' | 'loan'

export interface Player {
  id: string
  name: string
  displayName?: string
  birthDate?: string // ISO date (ex: 2003-05-18)
  age: number // Calculado a partir de birthDate ou idade estática
  agedAt?: string // ISO date do último aniversário na virada de uma temporada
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
  discipline?: Record<string, PlayerDiscipline> // Por id da competição
  contractUntil: string // ISO date
  salary: number
  value: number
  clubId: string | null // null = sem clube (agente livre)
  freeSince?: string // ISO date em que ficou sem clube
  retired?: boolean // Encerrou a carreira; continua salvo por causa do histórico
  listedFor?: PlayerListing[] // Oferecido pelo clube para venda, empréstimo ou ambos
  loan?: PlayerLoan // Informações de empréstimo (se emprestado)
  history: PlayerHistoryEntry[]
  recentMatches?: (number | null)[] // Notas nos últimos jogos do clube, do mais antigo ao mais novo; null = não jogou
}
