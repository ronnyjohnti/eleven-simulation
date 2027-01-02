import type { TacticalSetup, MatchTactics } from './tactics'
import type { Player } from './player'
import type { Club } from './club'
import type { Venue } from './venue'

export interface PenaltyKick {
  side: 'home' | 'away'
  playerId?: string
  scored: boolean
}

export interface PenaltyShootout {
  home: number
  away: number
  kicks?: PenaltyKick[] // Na ordem em que foram batidos; ausente em partidas antigas
}

export interface MatchResult {
  homeGoals: number
  awayGoals: number
  extraTime?: true // Decidida, ou levada aos pênaltis, depois da prorrogação
  penalties?: PenaltyShootout
}

export interface MatchEvent {
  minute: number
  type: 'goal' | 'yellow_card' | 'red_card' | 'substitution' | 'injury' | 'tactic_highlight'
  playerId?: string | undefined
  relatedPlayerId?: string | undefined
  clubId: string
  description: string // i18n key
}

export interface MatchSimulationTeamSnapshot {
  clubId: string
  players: Player[]
  tactics: MatchTactics
  substitutes: (Player | string)[]
  substitutionsMade: number
  injuredPlayerIds: string[]
  redCardedPlayerIds: string[]
}

export interface MatchSimulationSnapshot {
  minute: number
  rngState: number
  homeTeam: MatchSimulationTeamSnapshot
  awayTeam: MatchSimulationTeamSnapshot
  events: MatchEvent[]
  stats: MatchStats
  homeGoals: number
  awayGoals: number
  homePossessionTotal: number
  playerMinutes: Record<string, number>
  defending?: Record<string, DefensiveActions> // Ausente em partidas começadas em versões antigas
}

/** O que o jogador fez para tirar a bola do adversário ou defender o gol. */
export interface DefensiveActions {
  tackles: number
  interceptions: number
  clearances: number
  blocks: number
  saves: number
  duels: number
  duelsWon: number
}

export interface PlayerMatchPerformance {
  playerId: string
  isHome?: boolean // Lado em que jogou; ausente em partidas antigas
  minutesPlayed: number
  goals: number
  assists?: number
  yellowCards: number
  redCards: number
  injured: boolean
  fitness?: number // Ausente em partidas lidas do relatório salvo
  defending?: DefensiveActions // Ausente em partidas antigas
  rating?: number // Nota ao fim do jogo; ausente em partidas antigas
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
  // Ausentes em partidas antigas
  homeCorners?: number
  awayCorners?: number
  homeTackles?: number
  awayTackles?: number
  homePasses?: number
  awayPasses?: number
  homePassesCompleted?: number
  awayPassesCompleted?: number
}

export interface MatchSuspension {
  playerId: string
  clubId: string
  matches: number
  reason: 'red_card' | 'yellow_cards'
}

export interface Match {
  id: string
  competitionId: string
  seasonId?: string
  round: number
  leg?: 1 | 2 // Ida ou volta de um mata-mata; ausente em jogo único
  firstLegId?: string // Na volta, a partida de ida
  matchday?: number // Rodada dentro de uma fase de grupos ou de tabela única
  group?: number // Grupo da fase, a partir de 0
  isLastMatchday?: boolean
  homeClubId: string
  awayClubId: string
  homeClub?: Club
  awayClub?: Club
  date: string // ISO date
  status: 'scheduled' | 'simulated' | 'live'
  result?: MatchResult
  // O que aconteceu em campo fica no `MatchReport`: só a partida em andamento o traz consigo
  events?: MatchEvent[]
  tactics?: {
    home: TacticalSetup
    away: TacticalSetup
  }
  stats?: MatchStats
  seed: number
  liveState?: MatchSimulationSnapshot
  isBigMatch?: boolean // Na partida ao vivo: pesa quem cresce, ou some, nos jogos decisivos
  pitchQuality?: Venue['pitchQuality'] // Na partida ao vivo: o gramado do mandante
  /** Na partida ao vivo que pode ter prorrogação: os gols do jogo de ida, para cada lado desta. */
  extraTimeFrom?: { home: number; away: number }
  playerPerformances?: PlayerMatchPerformance[]
  suspensions?: MatchSuspension[] // Suspensões geradas nesta partida
}

/** Partida com tudo o que aconteceu em campo. */
export type DetailedMatch = Match & Required<Pick<Match, 'events' | 'tactics' | 'stats'>>

/** Lado de uma partida jogada. */
export interface MatchReportSide {
  formation: string
  lineup: [playerId: string, position: string, slot: number | null, rating: number | null][] // Titulares
  bench: [playerId: string, rating: number | null][] // Quem entrou durante o jogo
  defending?: string // Ações defensivas de cada um, na ordem de `lineup` e `bench`; ausente em partidas antigas
}

export type MatchReportEvent = [
  minute: number,
  type: number, // Índice em `REPORT_EVENTS`
  side: 0 | 1, // Mandante ou visitante
  playerId: string,
  relatedPlayerId?: string,
]

/** O mínimo para contar como foi uma partida, separado dela para que a semana não precise lê-lo. */
export interface MatchReport {
  id: string // O mesmo da partida
  competitionId: string
  home: MatchReportSide
  away: MatchReportSide
  events: MatchReportEvent[]
  stats: number[] // Na ordem de `REPORT_STATS`
  suspensions?: MatchSuspension[]
}

export function getMatchHomeClubId(match: Match): string {
  return match.homeClubId ?? match.homeClub?.id ?? ''
}

export function getMatchAwayClubId(match: Match): string {
  return match.awayClubId ?? match.awayClub?.id ?? ''
}
