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

export interface InboxOption {
  id: string
  label: string
  responseMessage: string
  moraleDelta?: number | undefined
  boardConfidenceDelta?: number | undefined
  playerId?: string | undefined
}

export interface InboxMessage {
  id: string
  clubId: string
  date: string // ISO date
  category: InboxCategory
  title: string
  subtitle: string
  body?: string | undefined
  read: boolean
  actionRoute?: string | undefined
  options?: InboxOption[] | undefined
  selectedOptionId?: string | undefined
}
