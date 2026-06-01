import type { ClubFinances } from './finance'
import type { TacticalProfile } from './tactics'

export interface Stadium {
  name: string
  capacity: number
}

export interface YouthAcademy {
  level: number // 1-20
}

export interface ClubAIProfile {
  type: 'seller' | 'buyer' | 'developer' | 'opportunist' | 'neutral'
  spendingAggression: number
  youthFocus: number
  tacticalPreference: string // TacticalStyle from tactics.ts
}

export interface Club {
  id: string
  name: string
  shortName: string
  gender: 'male' | 'female' | 'mixed'
  reputation: number // 0-100
  finances: ClubFinances
  stadium: Stadium
  tactics: TacticalProfile
  aiProfile: ClubAIProfile
  staffIds: string[]
  playerIds: string[]
  youthAcademy: YouthAcademy
}
