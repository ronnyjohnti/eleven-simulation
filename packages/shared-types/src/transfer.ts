import type { LocalizedText } from './text'

export type TransferStatus = 'pending' | 'accepted' | 'rejected' | 'countered'
export type TransferType = 'permanent' | 'loan'

/** Price for which the club that borrows the player may, or must, keep him. */
export interface LoanPurchase {
  type: 'option' | 'obligation'
  fee: number
}

export interface LoanDeal {
  id: string
  playerId: string
  fromClubId: string
  toClubId: string
  startDate: string // ISO date
  endDate: string // ISO date
  salaryShare: number // 0-1 proportion paid by borrowing club
  purchase?: LoanPurchase
  /** The club that borrows him cannot send him back before the end. */
  noEarlyReturn?: boolean
}

export interface TransferInstallment {
  id: string
  amount: number
  dueDate: string
}

export interface TransferObligationInstallment extends TransferInstallment {
  accruedInterest: number
  status: 'scheduled' | 'paid'
  paidAt?: string
}

export interface TransferWatchlistEntry {
  id: string
  clubId: string
  playerId: string
  addedAt: string // ISO date
}

export interface TransferNotice {
  id: string
  scheduledDate: string
  deliveredAt?: string
  index?: number
}

export interface TransferRenegotiation {
  id: string
  date: string
  schedule: TransferInstallment[]
  initiatedBy?: 'user' | 'director'
}

export interface TransferLegalCase {
  id: string
  jurisdiction: 'national_federation' | 'fifa'
  countryCode?: string
  status: 'filed' | 'ruled' | 'closed'
  filedAt: string
  rulingDate: string
  ruling?: 'adverse' | 'dismissed'
  resolvedAt?: string
}

export interface TransferBanStatus {
  active: boolean
  obligationId?: string
  creditorClubId?: string
  jurisdiction?: 'national_federation' | 'fifa'
  countryCode?: string
  startedAt?: string
}

/** Bonuses the buyer pays when the player or the club reaches the goal. */
export type TransferBonusId = 'championsLeague' | 'goals15'
export type TransferBonuses = Partial<Record<TransferBonusId, boolean>>

export interface TransferObligation {
  id: string
  /** The clause that created the debt. Without it, the debt is the fee of the transfer. */
  origin?: TransferBonusId | 'sellOn'
  transferId: string
  playerId: string
  debtorClubId: string
  creditorClubId: string
  originalFee: number
  createdAt: string
  installments: TransferObligationInstallment[]
  interestRateMonthly: number
  lastInterestAccrualDate?: string
  firstOverdueDate?: string
  renegotiationCount: number
  renegotiations: TransferRenegotiation[]
  patienceDeadline?: string
  notices: TransferNotice[]
  legalCase?: TransferLegalCase
  status: 'current' | 'overdue' | 'settled'
}

export interface TransferOffer {
  id: string
  playerId: string
  fromClubId: string
  toClubId: string // Vazio quando o jogador está sem clube
  type: TransferType
  fee: number
  /** What the buyer first offered, kept when a counter-offer changes the terms. */
  originalTerms?: { fee: number; paymentSchedule?: TransferInstallment[]; loan?: LoanDeal }
  salary: number
  contractYears: number
  status: TransferStatus
  date: string // ISO date
  loan?: LoanDeal
  paymentSchedule?: TransferInstallment[]
  responseText?: LocalizedText
  /** Only in saves created before texts were stored as translation keys. */
  responseReason?: string
  patienceDays?: number
  responseDeadline?: string // ISO date when offer expires due to club patience
  responseScheduledDate?: string // ISO date when AI will respond (between 1h and 3 days)
  downpayment?: number
  bonuses?: TransferBonuses
  /** Percentage of the profit of the next sale that goes to the selling club. */
  sellOnClause?: number
  /** Goals the player already had in the season when he was sold, which earn no bonus. */
  goalsBeforeTransfer?: { seasonId: string; goals: number }
  squadRole?: string
}

export interface TransferRecord {
  id: string
  playerId: string
  fromClubId: string // Vazio quando o jogador estava sem clube
  toClubId: string
  type: TransferType
  fee: number
  date: string // ISO date
  seasonId?: string
}

export interface TransferResponse {
  decision: TransferStatus
  reason?: LocalizedText
  counterOffer?: TransferOffer
}
