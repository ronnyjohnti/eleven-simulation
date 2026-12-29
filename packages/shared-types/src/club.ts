import type { ClubFinances } from './finance'
import type { TacticalProfile } from './tactics'
import type { VenueBooks } from './venue'

/** Where the club plays now, copied from the `Venue` that it uses. */
export interface Stadium {
  id?: string
  name: string
  capacity: number
  ticketPrice?: number // Média, em euros
  pitchQuality?: 'poor' | 'regular' | 'good' | 'excellent' | number // Qualidade do gramado
  city?: string
  isRented?: boolean // De outro dono, a quem o clube paga aluguel
}

/** Only in older bases, where the sponsors of the shirt were just names. */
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
  /** `offensive` or `defensive`; any other lets the club choose by its squad and size. */
  tacticalPreference: string
  formation?: string // Ausente: a que melhor serve ao elenco
}

export const TITLE_TYPES = [
  'national',
  'cup',
  'regional',
  'continental',
  'intercontinental',
] as const
export type TitleType = (typeof TITLE_TYPES)[number]

export interface ClubTrophy {
  id: string
  competitionId?: string
  name: string
  year: number
  type?: TitleType // Ausente em carreiras antigas
}

export interface ClubColors {
  primary: string
  secondary: string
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
  stadiumId?: string // Estádio principal, próprio ou alugado
  agreedRent?: number // Aluguel por ano combinado antes de o dono mudar o preço, em euros
  venueBooks?: VenueBooks // Ausente em carreiras antigas, em que todo clube era dono do estádio
  tactics: TacticalProfile
  aiProfile: ClubAIProfile
  staffIds: string[]
  playerIds: string[]
  youthAcademy: YouthAcademy
  trainingCenter?: TrainingCenter // Ausente: nível de acordo com a reputação
  trophies?: ClubTrophy[]
  colors?: ClubColors
}
