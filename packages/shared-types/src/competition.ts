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
  clearYellowsAfterRound?: number | number[] // Zera os amarelos ao fim destas rodadas/fases
}

/** Clubes que entram em uma fase da copa, vindos do país dela. */
export type CupEntry =
  | { from: 'league'; leagueId: string } // Todos os clubes da liga
  | { from: 'ranking'; clubs: number } // Por reputação: os melhores entram nas fases mais tardias
  | { from: 'winners'; clubs: number; clubIds?: string[] } // Campeões; os citados valem na 1ª edição

/** Uma fase de copa, com as semanas contadas a partir do início da temporada. */
export interface CupPhase {
  weeks: [number] | [number, number] // Jogo único, ou ida e volta
  regional?: boolean // Sorteio que prefere adversários próximos
  avoidSameState?: boolean
  entries?: CupEntry[] // Quem entra nesta fase, além dos vencedores da anterior
}

/** O que uma edição de copa segue; fica no banco de dados e é copiado para o save. */
export interface CupFormat {
  phases: CupPhase[]
  discipline?: DisciplineRules
  foreignPlayerLimit?: number | null
}

/** Clube que só existe para a copa; sem jogadores no banco, recebe um elenco gerado. */
export interface CupGuestClub {
  id: string
  name: string
  shortName: string
  reputation: number
  state?: string
}

export interface CupDefinition extends CupFormat {
  id: string
  name: string
  country: string
  guestClubs?: CupGuestClub[]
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
  cupPhases?: CupPhase[] // Ausente em copas criadas antes das fases
  nextCupFormat?: CupFormat // Formato que vale a partir da próxima edição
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
  entryPhases?: Record<string, number> // Fase em que cada clube entra na copa
  rounds: Round[]
  standings?: Standing[]
}
