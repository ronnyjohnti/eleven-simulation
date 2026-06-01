import type { MatchTactics } from './tactics'

export interface MatchResult {
  homeGoals: number
  awayGoals: number
}

export interface MatchEvent {
  minute: number
  type: 'goal' | 'yellow_card' | 'red_card' | 'substitution' | 'injury' | 'tactic_highlight'
  playerId?: string | undefined
  clubId: string
  description: string // i18n key
}

export interface MatchStats {
  homePossession: number
  awayPossession: number
  homeShots: number
  awayShots: number
  homeShotsOnTarget: number
  awayShotsOnTarget: number
  homeFouls: number
  awayFouls: number
  homeYellowCards: number
  awayYellowCards: number
  homeRedCards: number
  awayRedCards: number
  homexG: number
  awayxG: number
}

export interface Match {
  id: string
  competitionId: string
  round: number
  homeClubId: string
  awayClubId: string
  date: string // ISO date
  status: 'scheduled' | 'simulated' | 'live'
  result?: MatchResult
  events: MatchEvent[]
  tactics: {
    home: MatchTactics
    away: MatchTactics
  }
  stats: MatchStats
  seed: number
}
