export interface SeasonSummary {
  championId: string
  relegatedIds: string[]
  promotedIds: string[]
  topScorerId?: string
  topAssistsId?: string
  mvpId?: string
}

export interface SeasonSnapshot {
  seasonId: string
  year: number
  createdAt: string // ISO date
  summary: SeasonSummary
}

export interface Save {
  id: string
  name: string
  version: string
  createdAt: string // ISO date
  updatedAt: string // ISO date
  currentDate: string // in-game ISO date
  playerClubId: string
  careerMode: 'manager' | 'coach' | 'director'
  gender: 'male' | 'female' | 'mixed'
  seasons: SeasonSnapshot[]
}
