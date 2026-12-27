import type { ClubFinances } from './finance'
import type { TacticalProfile } from './tactics'

export interface Stadium {
  id?: string
  name: string
  capacity: number
  ticketPrice?: number // Média, em euros
  pitchQuality?: 'poor' | 'regular' | 'good' | 'excellent' | number // Qualidade do gramado
  city?: string
}

export interface KitSponsorships {
  kitSupplier?: string // Material esportivo (Nike, Adidas, Puma, etc.)
  master?: string // Patrocínio master (peito)
  sleeve?: string // Manga
  back?: string // Costas
}

export interface YouthAcademy {
  level: number // 1-20
  opened?: boolean // Os primeiros jovens da carreira já foram revelados
}

export interface TrainingCenter {
  level: number // 1-20
}

export interface ClubAIProfile {
  type: 'seller' | 'buyer' | 'developer' | 'opportunist' | 'neutral'
  spendingAggression: number
  youthFocus: number
  tacticalPreference: string // TacticalStyle from tactics.ts
}

export interface ClubTrophy {
  id: string
  competitionId?: string
  name: string
  year: number
}

export interface ClubColors {
  primary: string
  secondary: string
}

export function clubLogoUrl(clubId?: string | null): string {
  if (!clubId) return ''
  return `/clubs/${clubId}.png`
}

export interface Club {
  id: string
  name: string
  shortName: string
  countryCode?: string
  state?: string // Sigla do estado (clubes do Brasil)
  competitionId?: string
  gender: 'male' | 'female' | 'mixed'
  reputation: number // 0-100
  headCoachName?: string // Nome do técnico
  kitSponsors?: KitSponsorships // Patrocínios de uniforme (master, manga, costas, fornecedor)
  finances: ClubFinances
  stadium: Stadium
  tactics: TacticalProfile
  aiProfile: ClubAIProfile
  staffIds: string[]
  playerIds: string[]
  youthAcademy: YouthAcademy
  trainingCenter?: TrainingCenter // Ausente: nível de acordo com a reputação
  trophies?: ClubTrophy[]
  colors?: ClubColors
}
