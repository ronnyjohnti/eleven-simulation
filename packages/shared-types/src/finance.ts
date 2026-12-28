import type { LocalizedText } from './text'

/** ISO 4217, such as `BRL`. */
export type CurrencyCode = string

export interface ExchangeRates {
  base: CurrencyCode
  date: string // Dia da cotação
  /** Read when the career was created, or from the table that comes with the game. */
  source: 'live' | 'table'
  /** Units of each currency for one unit of the base. */
  rates: Record<CurrencyCode, number>
}

export type FinanceCategory =
  | 'sponsorship'
  | 'broadcast'
  | 'operating'
  | 'tickets'
  | 'prize'
  | 'wages'
  | 'staff'
  | 'interest'
  | 'debt'
  | 'maintenance'
  | 'rent'
  | 'administration'
  | 'infrastructure'
  | 'transfer'
  | 'transfer_interest'

export interface FinanceEntry {
  amount: number
  /** A `FinanceCategory`, or its Portuguese name in saves created before the codes existed. */
  category: string
  text?: LocalizedText
  /** Only in saves created before texts were stored as translation keys. */
  description?: string
  date: string // ISO date
}

export interface Sponsorship {
  type: 'master' | 'sleeve' | 'back' | 'kit' | 'regional' | 'naming_rights'
  value: number
  contractUntil: string // ISO date
  sponsorName: string
  companyId?: string // Em bases: o nome é copiado da empresa ao criar a carreira
}

/** The deal of a club that sells its own matches, in euros. */
export interface BroadcastDeal {
  companyName: string
  companyId?: string
  leagueId: string
  yearlyValue: number
  /** Part from 0 to 1 that is paid at the end of the season, by the final position. */
  positionShare: number
  contractUntil: string // ISO date
}

/** Television money of a league, in its currency. */
export interface LeagueBroadcast {
  /** The league sells the matches and shares the money, or each club signs its own deal. */
  model: 'league' | 'individual'
  total: number // Por temporada
  // Percentuais: igual para todos, pela posição final e pela audiência
  equal: number
  position: number
  audience: number
  companyIds?: string[] // Quem transmite; sem elas, as empresas de TV do país
  companyNames?: string[] // Copiados para a carreira
}

export interface Debt {
  amount: number
  interestRate: number
  dueDate: string // ISO date
  creditorName: string
}

export interface ClubFinances {
  balance: number
  weeklyWage: number
  /**
   * Other fixed weekly income (members, products, owner), set once per club. When it is negative,
   * the club has administrative costs above it.
   */
  operatingRevenue?: number
  transferBudget: number
  /** Paid at once by a club of the computer in the year, less part of what it sold. */
  signings?: { year: number; amount: number }
  revenues: FinanceEntry[]
  expenses: FinanceEntry[]
  sponsors: Sponsorship[]
  broadcast?: BroadcastDeal
  /** Television money of the week. Absent in careers from before the broadcast deals. */
  broadcastIncome?: number
  /** Weekly worth of what the final position should pay at the end of the season. */
  broadcastBonus?: number
  debts: Debt[]
}
