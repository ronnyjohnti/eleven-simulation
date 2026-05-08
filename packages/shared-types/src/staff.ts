export type StaffRole =
  | 'head_coach'
  | 'assistant'
  | 'goalkeeper_coach'
  | 'fitness'
  | 'scout'
  | 'doctor'

export interface StaffAttributes {
  tactical: number
  technical: number
  motivating: number
  physiotherapy: number
  judgingPlayerAbility: number
  judgingPlayerPotential: number
}

export interface StaffMember {
  id: string
  name: string
  role: StaffRole
  attributes: StaffAttributes
  salary: number
  contractUntil: string // ISO date
}
