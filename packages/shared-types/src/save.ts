import type { Company } from './company'
import type { ExchangeRates } from './finance'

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
  exchange?: ExchangeRates // Cotação do dia em que a carreira foi criada
}
