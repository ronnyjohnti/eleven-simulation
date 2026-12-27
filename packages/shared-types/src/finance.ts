export interface FinanceEntry {
  amount: number
  category: string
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
