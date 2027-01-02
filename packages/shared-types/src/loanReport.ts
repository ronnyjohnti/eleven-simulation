import type { DefensiveActions } from './match'
import type { LocalizedEntity } from './text'

/** O que o jogador fez pelo clube que o pegou emprestado. */
export interface LoanSpell {
  playerId: string
  clubId: string
  startedAt?: string // ISO date; ausente quando a carreira já começou com ele emprestado
  clubMatches: number // Jogos oficiais do clube no período
  appearances: number
  starts: number
  minutes: number
  goals: number
  assists: number
  yellowCards: number
  redCards: number
  averageRating: number | null // null = não jogou
  defending?: DefensiveActions // Só dos jogos que têm esse registro
}

export type LoanPerformance = 'excellent' | 'good' | 'regular' | 'poor' | 'tooFew' | 'unused'

/** Papel no clube que o pegou emprestado. */
export type LoanRole = 'undisputed' | 'starter' | 'rotation' | 'backup' | 'unused' | 'noMatches'

/** Papel que o analista vê para ele no elenco para o qual voltou. */
export type SquadRole = 'key' | 'starter' | 'contender' | 'prospect' | 'backup' | 'surplus'

/** Relatório do analista sobre um jogador que voltou de empréstimo. */
export interface LoanReport extends LoanSpell {
  performance: LoanPerformance
  roleThere: LoanRole
  roleHere: SquadRole
  rank: number // Lugar entre os jogadores do elenco que fazem a mesma função
  groupSize: number
  rivals: LocalizedEntity[] // Quem disputa o lugar com ele, do melhor ao pior
  ability: number
  abilityAtStart?: number // Ausente nos empréstimos feitos antes de o jogo guardar isso
}
