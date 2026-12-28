import type { Company } from './company'
import type { ExchangeRates } from './finance'
import type { LocalizedText } from './text'

export interface SeasonSummary {
  championId: string
  relegatedIds: string[]
  promotedIds: string[]
  topScorerId?: string
  topAssistsId?: string
  mvpId?: string
}

export interface SeasonSnapshot {
  seasonId: string
  year: number
  label?: string // `2025/26` quando a temporada passa de um ano para o outro
  createdAt: string // ISO date
  /** Club the manager was in charge of; absent in seasons played before it was kept. */
  managedClubId?: string
  summary: SeasonSummary
}

/** O que a diretoria do clube pensa do técnico. */
export interface BoardState {
  clubId: string
  confidence: number // 0-100
  weeksCritical: number // Semanas seguidas em que a demissão esteve perto
  weeksInDebt: number // Semanas seguidas com o caixa negativo
}

export interface ManagerJobOffer {
  clubId: string
  clubName: string
  reputation: number
  budget: number
  reason: LocalizedText
}

export interface ManagerDismissal {
  clubId: string
  date: string // ISO date
  reason: 'results' | 'money' | 'season'
}

/** Ações para o elenco inteiro, uma vez por semana cada. */
export type SquadAction = 'rest' | 'meeting' | 'medical'

/** Situação do técnico na carreira. */
export interface ManagerStatus {
  reputation?: number // 0-100; ausente: a do clube em que começou
  board?: BoardState
  jobOffers?: { offers: ManagerJobOffer[]; until: string } // Até quando os clubes esperam
  squadActions?: Partial<Record<SquadAction, string>> // Dia em que cada ação coletiva foi usada
  dismissal?: ManagerDismissal // Sem clube até aceitar uma proposta
}

export interface Save {
  id: string
  name: string
  version: string
  createdAt: string // ISO date
  updatedAt: string // ISO date
  currentDate: string // in-game ISO date
  playerClubId: string
  careerMode: 'manager' | 'coach' | 'director'
  gender: 'male' | 'female' | 'mixed'
  seasons: SeasonSnapshot[]
  companies?: Company[] // Marcas e empresas de TV da base
  manager?: ManagerStatus // Ausente em carreiras antigas
  backupReminderOn?: string // Dia da carreira em que o jogo lembra de exportar o save
  exchange?: ExchangeRates // Cotação do dia em que a carreira foi criada
}
