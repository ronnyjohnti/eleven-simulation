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
  /** Club the manager was in charge of; absent in seasons played before it was kept. */
  managedClubId?: string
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
