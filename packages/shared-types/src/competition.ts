export interface TransferWindow {
  start: string // ISO date
  end: string // ISO date
}

export type CompetitionFormat =
  | 'round_robin' // Pontos corridos
  | 'knockout' // Mata-mata simples
  | 'groups_knockout' // Fase de grupos + Mata-mata
  | 'two_legged_knockout' // Mata-mata ida e volta

export interface PrizeMoney {
  champion?: number
  runnerUp?: number
  semiFinalist?: number
  participation?: number
}

export interface YellowCardBan {
  yellowCards: number // Total de amarelos na competição que gera a suspensão
  matches: number // Partidas de suspensão
  untilRound?: number // Só vale se o cartão sair até esta rodada
}

export interface DisciplineRules {
  yellowCardBans: YellowCardBan[] // Em ordem crescente de amarelos
  repeatEvery?: number // Após o último degrau, suspende 1 partida a cada N amarelos
  clearYellowsAfterRound?: number // Zera os amarelos ao fim desta rodada/fase
}

export interface CompetitionRules {
  teamCount: number
  format?: CompetitionFormat
  foreignPlayerLimit: number | null
  maxRegisteredPlayers?: number // Máximo de inscritos
  squadNumberingRule?: 'free' | '1_to_99' | '1_to_25' | 'strict_starting_11' // Regra de numeração
  transferWindows: TransferWindow[]
  promotionSpots: number
  relegationSpots: number
  continentalSpots?: number // Quantidade de classificados para continentais
  pointsForWin: number
  prizes?: PrizeMoney // Valores dos prêmios
  discipline?: DisciplineRules // Suspensão por acúmulo de cartões
}

export interface Round {
  number: number
  matchIds: string[]
}

export interface Standing {
  clubId: string
  played: number
  won: number
  drawn: number
  lost: number
  goalsFor: number
  goalsAgainst: number
  points: number
}

export interface Competition {
  id: string
  name: string
  type: 'league' | 'cup' | 'continental'
  gender: 'male' | 'female'
  country?: string
  tier?: number
  championId?: string
  rules: CompetitionRules
  seasonId: string
  clubIds: string[]
  rounds: Round[]
  standings?: Standing[]
}
