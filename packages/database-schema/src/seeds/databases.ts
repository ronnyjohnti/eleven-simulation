import { BRAZIL_SERIE_A_CLUBS } from './brazil-serie-a'
import { BRAZIL_SERIE_B_CLUBS } from './brazil-serie-b'
import type {
  Company,
  CompetitionDeal,
  CompetitionSeason,
  CupDefinition,
  CurrencyCode,
  LeagueBroadcast,
  TitleType,
  Venue,
  TransferWindow,
} from '@eleven/shared-types'
import { COPA_DO_BRASIL } from './brazil-cup-clubs'
import { leagueBroadcast } from './finances'
import { FOREIGN_CLUBS, FOREIGN_LEAGUES_META } from './foreign-leagues'

export interface DatabaseLeagueDefinition {
  id: string
  name: string
  country: string
  tier: number // Obrigatório ter tier por país
  turns?: 1 | 2 // Sem ele, o jogo decide pelo número de clubes
  relegationSpots?: number
  promotionSpots?: number
  continentalSpots?: number
  foreignPlayerLimit?: number
  maxRegisteredPlayers?: number
  squadNumberingRule?: 'free' | '1_to_99' | '1_to_25' | 'strict_starting_11'
  prizes?: {
    champion?: number
    runnerUp?: number
    participation?: number
  }
  currency?: CurrencyCode // Moeda dos prêmios; sem ela, a do país
  broadcast?: LeagueBroadcast | undefined // Na moeda da liga; sem ele, a renda fixa do clube cobre a TV
  season?: CompetitionSeason // Sem ela, o ano civil
  transferWindows?: TransferWindow[] // Sem elas, as usuais do calendário da liga
  titleType?: TitleType // Sem ele, nacional
  deals?: CompetitionDeal[] // Patrocínio; a TV fica em `broadcast`
  clubIds: string[]
}

export interface DatabaseDefinition {
  id: string
  name: string
  description?: string
  startDate: string // ISO date
  leagues: DatabaseLeagueDefinition[]
  cups?: CupDefinition[] // Formato e clubes de cada copa; o jogo só executa o que está aqui
  stadiums?: Venue[] // Sem eles, o jogo os tira dos clubes
  companies?: Company[] // Marcas e empresas de TV
}

const BRAZIL_SERIE_A_CLUB_IDS = BRAZIL_SERIE_A_CLUBS.map((c) => c.id)
const BRAZIL_SERIE_B_CLUB_IDS = BRAZIL_SERIE_B_CLUBS.map((c) => c.id)

export const DATABASES: DatabaseDefinition[] = [
  {
    id: 'eleven-vanilla',
    name: 'Eleven Vanilla',
    description: 'Brasileirão Série A & B + Copa do Brasil + Ligas Estrangeiras',
    startDate: '2025-01-01T00:00:00.000Z',
    leagues: [
      {
        id: 'br-serie-a',
        name: 'Série A (Brasil)',
        country: 'BRA',
        tier: 1,
        broadcast: leagueBroadcast('br-serie-a', BRAZIL_SERIE_A_CLUB_IDS.length),
        clubIds: BRAZIL_SERIE_A_CLUB_IDS,
      },
      {
        id: 'br-serie-b',
        name: 'Série B (Brasil)',
        country: 'BRA',
        tier: 2,
        broadcast: leagueBroadcast('br-serie-b', BRAZIL_SERIE_B_CLUB_IDS.length),
        clubIds: BRAZIL_SERIE_B_CLUB_IDS,
      },
      ...FOREIGN_LEAGUES_META.map((league) => {
        const clubIds = FOREIGN_CLUBS.filter((c) => c.leagueId === league.id).map((c) => c.id)
        return {
          id: league.id,
          name: league.name,
          country: league.country,
          tier: league.tier,
          broadcast: leagueBroadcast(league.id, clubIds.length),
          clubIds,
        }
      }),
    ],
    cups: [COPA_DO_BRASIL],
  },
]
