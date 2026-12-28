import type { TitleType } from './club'
import type { CompetitionDeal } from './company'
import type { CurrencyCode, LeagueBroadcast } from './finance'

/** Período em que os clubes podem registrar jogadores; os dias são `MM-DD`. */
export interface TransferWindow {
  start: string
  end: string
}

export type CompetitionFormat =
  | 'round_robin' // Pontos corridos
  | 'knockout' // Mata-mata simples
  | 'groups_knockout' // Fase de grupos + Mata-mata
  | 'two_legged_knockout' // Mata-mata ida e volta

/** Quando uma competição é disputada; os dias são `MM-DD`. */
export interface CompetitionSeason {
  start: string // Começo da temporada: a edição anterior dá lugar à nova
  firstMatch?: string // Sem ele, a primeira semana da temporada
  lastMatch?: string // Ligas: as rodadas se espalham até este dia. Sem ele, uma por semana
  everyYears?: number // Intervalo entre as edições
  editionYear?: number // Um ano em que houve edição, quando não é anual
}

export interface PrizeMoney {
  champion?: number
  runnerUp?: number
  semiFinalist?: number // Só em bancos antigos; o jogo não paga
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

/** Clubes que entram em uma fase da copa. */
export type CupEntry =
  // Todos os clubes da liga, ou só os destas posições na temporada anterior
  // Os citados ocupam as vagas na 1ª edição, quando ainda não há tabela
  | { from: 'league'; leagueId: string; places?: [first: number, last: number]; clubIds?: string[] }
  | { from: 'ranking'; clubs: number } // Do país, por reputação: os melhores entram mais tarde
  | { from: 'winners'; clubs: number; clubIds?: string[] } // Campeões; os citados valem na 1ª edição
  // O campeão, ou o vice, da edição mais recente de outra copa. Sem ele, ou se ele já entra por
  // outro caminho, vai o melhor da liga; os citados valem na 1ª edição e quando não há liga
  | {
      from: 'cup'
      cupId: string
      place?: 'champion' | 'runnerUp'
      leagueId?: string
      clubIds?: string[]
    }
  // Os campeões das últimas edições de outra copa e, para completar, os de melhor campanha nelas
  | {
      from: 'champions'
      cupId: string
      editions: number
      clubs: number
      perCountry?: number // Limite por país, que não vale para os campeões
      clubIds?: string[] // Na 1ª edição
    }
  // Eliminados de uma fase de outra copa em andamento, ou só os destas posições nos grupos dela
  | { from: 'cupPhase'; cupId: string; phase: number; clubs: number; places?: [number, number] }
  | { from: 'clubs'; clubIds: string[] } // Sempre estes clubes

export type CupPhaseKind =
  | 'knockout' // Mata-mata
  | 'groups' // Todos contra todos em cada grupo
  | 'swiss' // Tabela única, em que cada clube enfrenta só alguns adversários

/** Quem passa de uma fase de grupos ou de tabela única, e para onde vai. */
export interface CupQualification {
  places: [first: number, last: number] // Posições no grupo, ou na tabela única
  best?: number // Só os melhores destas posições, comparando todos os grupos
  phase?: number // Fase de destino; sem ela, a seguinte
}

/** Uma fase de copa, com as semanas contadas a partir do início da temporada. */
export interface CupPhase {
  kind?: CupPhaseKind // Sem ele, mata-mata
  name?: string // Sem ele, o jogo dá o nome: oitavas de final, fase de grupos...
  weeks: number[] // Mata-mata: uma (jogo único) ou duas (ida e volta). Outras: uma por rodada
  entries?: CupEntry[] // Quem entra nesta fase, além dos classificados das anteriores
  draw?: 'open' | 'seeded' // Sorteio livre, ou a melhor campanha contra a pior
  regional?: boolean // Sorteio que prefere adversários próximos
  avoidSameState?: boolean
  extraTime?: boolean // Mata-mata: empate leva à prorrogação antes dos pênaltis
  groups?: number // Quantidade de grupos
  turns?: 1 | 2 // Turnos dentro do grupo
  qualify?: CupQualification[] // Nas fases de grupos e de tabela única
  prize?: number // Pago a cada clube que disputa a fase
  winPrize?: number // Pago por vitória na fase
  drawPrize?: number
}

/** O que uma edição de copa segue; fica no banco de dados e é copiado para o save. */
export interface CupFormat {
  phases: CupPhase[]
  discipline?: DisciplineRules
  foreignPlayerLimit?: number | null
  prizes?: PrizeMoney
  currency?: CurrencyCode // Moeda dos prêmios; sem ela, a do país
  exchangeRate?: number // Unidades da moeda por euro, do início da carreira
  daysAfterLeague?: number // Dia dos jogos, contado da rodada da liga: 3 a 5
  notInCups?: string[] // Copas da mesma temporada cujos clubes não entram nesta
  season?: CompetitionSeason // Sem ela, o ano civil
  championPhase?: number // Fase em que o campeão tem vaga garantida na edição seguinte
  states?: string[] // Copa regional: só clubes destes estados entram por reputação
  titleType?: TitleType // Sem ele, o jogo decide pelos clubes que disputam
  deals?: CompetitionDeal[] // Patrocínio e TV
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
  transferWindows: TransferWindow[] // Vazio: as janelas usuais do calendário da liga
  promotionSpots: number
  relegationSpots: number
  continentalSpots?: number // Quantidade de classificados para continentais
  pointsForWin: number
  prizes?: PrizeMoney // Valores dos prêmios, na moeda da competição
  currency?: CurrencyCode // Ausente em saves antigos, com tudo na mesma unidade
  exchangeRate?: number // Unidades da moeda por euro
  broadcast?: LeagueBroadcast // Direitos de transmissão da liga
  discipline?: DisciplineRules // Suspensão por acúmulo de cartões
  turns?: 1 | 2 // Turnos de uma liga; sem ele, o jogo decide pelo número de clubes
  daysAfterLeague?: number // Dia dos jogos da copa
  championPhase?: number // Fase em que o campeão da copa tem vaga garantida
  season?: CompetitionSeason // Ausente em saves antigos, que seguem o ano civil
  notInCups?: string[] // Copas da mesma temporada cujos clubes não entram nesta
  states?: string[] // Estados de uma copa regional
  titleType?: TitleType
  deals?: CompetitionDeal[]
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
  runnerUpId?: string // Só em copas
  rules: CompetitionRules
  seasonId: string
  clubIds: string[]
  entryPhases?: Record<string, number> // Fase em que cada clube entra na copa
  phaseClubs?: Record<number, string[]> // Classificados que já esperam por cada fase
  rounds: Round[]
  standings?: Standing[]
}
