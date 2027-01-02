import type { LoanPurchase } from './transfer'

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
  competitionId?: string // Edição da competição; ausente em linhas antigas, que somam todas
  appearances: number
  substituteAppearances?: number // Quantos dos jogos começou no banco; ausente em linhas antigas
  goals: number
  assists: number
  yellowCards?: number
  redCards?: number
  averageRating: number
}

export type PlayerAwardType = 'mvp' | 'topScorer' | 'topAssists'

/** Prêmio individual em uma edição de uma competição. */
export interface PlayerAward {
  type: PlayerAwardType
  competitionId: string
  competitionName: string
  seasonId: string
  clubId: string
  value: number // Gols, assistências ou nota média
}

/** Temporadas antigas de um jogador, que a semana não precisa ler. */
export interface PlayerArchive {
  id: string // O mesmo do jogador
  history: PlayerHistoryEntry[]
}

export interface PlayerLoan {
  loanedFromClubId: string // Clube detentor dos direitos
  loanUntil: string // ISO date
  wageSharePercentage?: number // 0-100
  purchase?: LoanPurchase // Preço combinado para ficar com o jogador
  noEarlyReturn?: boolean // Não pode ser devolvido antes do fim
  abilityAtStart?: number // Nível com que chegou, para medir a evolução
}

/** Contrato já assinado com outro clube, que começa quando o atual termina */
export interface PlayerPreContract {
  clubId: string
  salary: number
  contractUntil: string // ISO date
  releaseClause?: number
  signedAt: string // ISO date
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
  releaseClause?: number // Multa: por este valor, o clube não pode recusar a venda
  preContract?: PlayerPreContract
  value: number
  clubId: string | null // null = sem clube (agente livre)
  freeSince?: string // ISO date em que ficou sem clube
  joinedAt?: string // ISO date em que um clube do computador o comprou
  retired?: boolean // Encerrou a carreira; continua salvo por causa do histórico
  listedFor?: PlayerListing[] // Oferecido pelo clube para venda, empréstimo ou ambos
  loan?: PlayerLoan // Informações de empréstimo (se emprestado)
  history: PlayerHistoryEntry[] // Uma linha por temporada, clube e competição; as antigas vão para o `PlayerArchive`
  awards?: PlayerAward[]
  recentMatches?: (number | null)[] // Notas nos últimos jogos do clube, do mais antigo ao mais novo; null = não jogou
}
