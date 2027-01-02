import type { LoanReport } from './loanReport'
import type { LocalizedText } from './text'

export type InboxCategory =
  | 'match'
  | 'transfer'
  | 'scout'
  | 'medical'
  | 'youth'
  | 'competition'
  | 'fifa'
  | 'finance'
  | 'press'
  | 'locker_room'
  | 'board'

export interface InboxOption {
  id: string
  text?: { label: LocalizedText; response: LocalizedText } | undefined
  /** Only in saves created before texts were stored as translation keys. */
  label?: string | undefined
  responseMessage?: string | undefined
  moraleDelta?: number | undefined
  boardConfidenceDelta?: number | undefined
  playerId?: string | undefined
}

export interface InboxCupTie {
  homeClubId: string
  awayClubId: string
}

export interface InboxMessage {
  id: string
  clubId: string
  date: string // ISO date
  /** Order of arrival, for messages of the same date. */
  receivedAt?: number | undefined
  category: InboxCategory
  text?: { title: LocalizedText; subtitle: LocalizedText; body?: LocalizedText } | undefined
  /** Only in saves created before texts were stored as translation keys. */
  title?: string | undefined
  subtitle?: string | undefined
  body?: string | undefined
  /** Ties of the round announced by a cup draw. */
  cupTies?: InboxCupTie[] | undefined
  /** What the analyst says of a player back from a loan. */
  loanReport?: LoanReport | undefined
  read: boolean
  actionRoute?: string | undefined
  options?: InboxOption[] | undefined
  selectedOptionId?: string | undefined
}
