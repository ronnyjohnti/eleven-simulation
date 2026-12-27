import type { LocalizedText } from './text'

export type FinanceCategory =
  | 'sponsorship'
  | 'operating'
  | 'tickets'
  | 'prize'
  | 'wages'
  | 'staff'
  | 'interest'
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
  type: 'master' | 'sleeve' | 'kit' | 'regional' | 'naming_rights'
  value: number
  contractUntil: string // ISO date
  sponsorName: string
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
  /** Fixed weekly income (TV rights, members, merchandising), set once per club. */
  operatingRevenue?: number
  transferBudget: number
  revenues: FinanceEntry[]
  expenses: FinanceEntry[]
  sponsors: Sponsorship[]
  debts: Debt[]
}
