import type {
  DefensiveActions,
  DetailedMatch,
  Match,
  MatchEvent,
  MatchReport,
  MatchReportSide,
  MatchStats,
  PlayerMatchPerformance,
  TacticalSetup,
} from '@eleven/shared-types'
import { emptyMatchStats, matchClubIds } from '../calendar/userMatch'
import { EXTRA_TIME_MINUTES, MATCH_MINUTES } from './simulator'

/** Events worth keeping. The order is part of the saved format: add new ones at the end. */
const REPORT_EVENTS: MatchEvent['type'][] = [
  'goal',
  'yellow_card',
  'red_card',
  'substitution',
  'injury',
]
/** The order is part of the saved format: add new ones at the end. */
const REPORT_STATS: (keyof MatchStats)[] = [
  'homePossession',
  'awayPossession',
  'homeShots',
  'awayShots',
  'homeShotsOnTarget',
  'awayShotsOnTarget',
  'homeFouls',
  'awayFouls',
  'homeYellowCards',
  'awayYellowCards',
  'homeRedCards',
  'awayRedCards',
  'homexG',
  'awayxG',
  'homeCorners',
  'awayCorners',
  'homeTackles',
  'awayTackles',
  'homePasses',
  'awayPasses',
  'homePassesCompleted',
  'awayPassesCompleted',
]

/** The order is part of the saved format: add new ones at the end. */
const REPORT_ACTIONS: (keyof DefensiveActions)[] = [
  'tackles',
  'interceptions',
  'clearances',
  'blocks',
  'saves',
  'duels',
  'duelsWon',
]
/** Each count takes one character, as there are hundreds of thousands of them in a save. */
const COUNT_BASE = 36

const packActions = (actions: DefensiveActions | undefined): string =>
  REPORT_ACTIONS.map((key) => Math.min(COUNT_BASE - 1, actions?.[key] ?? 0).toString(COUNT_BASE)).join('')

function unpackActions(packed: string, index: number): DefensiveActions {
  const counts = packed.slice(index * REPORT_ACTIONS.length, (index + 1) * REPORT_ACTIONS.length)
  return Object.fromEntries(
    REPORT_ACTIONS.map((key, place) => [key, parseInt(counts[place] ?? '0', COUNT_BASE)]),
  ) as unknown as DefensiveActions
}

const round = (value: number, digits: number) => Number(value.toFixed(digits))

/** The match without what happened on the pitch, light enough to be read every week. */
export function withoutDetails(match: Match): Match {
  const light = { ...match }
  delete light.events
  delete light.tactics
  delete light.stats
  delete light.playerPerformances
  delete light.suspensions
  delete light.liveState
  delete light.homeClub
  delete light.awayClub
  delete light.isBigMatch
  delete light.pitchQuality
  delete light.extraTimeFrom
  return light
}

/** A match ends with whoever came on in the lineup, so the changes are undone from the last one. */
function startersOf(lineup: TacticalSetup['lineup'], events: MatchEvent[]) {
  const starters = lineup.map(({ playerId, player, position, slot }) => ({
    id: playerId ?? player?.id ?? '',
    position,
    slot: slot ?? null,
  }))
  const changes = events.filter(({ type }) => type === 'substitution')
  for (const { playerId, relatedPlayerId } of [...changes].reverse()) {
    const entry = starters.find(({ id }) => id === playerId)
    if (entry && relatedPlayerId) entry.id = relatedPlayerId
  }
  return starters.filter(({ id }) => id)
}

/** What is kept of a played match. */
export function createMatchReport(match: Match): MatchReport | undefined {
  const { events = [], tactics, stats, playerPerformances = [], suspensions } = match
  if (match.status !== 'simulated' || !tactics || !stats) return undefined
  const { homeClubId } = matchClubIds(match)
  const ratings = new Map(
    playerPerformances.map(({ playerId, rating }) => [
      playerId,
      rating === undefined ? null : round(rating, 1),
    ]),
  )
  const actions = new Map(playerPerformances.map((item) => [item.playerId, item.defending]))
  const side = (setup: TacticalSetup, isHome: boolean): MatchReportSide => {
    const own = events.filter(({ clubId }) => (clubId === homeClubId) === isHome)
    const lineup = startersOf(setup.lineup, own).map(
      ({ id, position, slot }): MatchReportSide['lineup'][number] => [
        id,
        position,
        slot,
        ratings.get(id) ?? null,
      ],
    )
    const bench = own.flatMap(({ type, playerId }): MatchReportSide['bench'] =>
      type === 'substitution' && playerId ? [[playerId, ratings.get(playerId) ?? null]] : [],
    )
    const played = [...lineup, ...bench].map(([id]) => actions.get(id))
    return {
      formation: setup.formation,
      lineup,
      bench,
      ...(played.some(Boolean) ? { defending: played.map(packActions).join('') } : {}),
    }
  }
  return {
    id: match.id,
    competitionId: match.competitionId,
    home: side(tactics.home, true),
    away: side(tactics.away, false),
    events: events.flatMap(({ type, minute, clubId, playerId = '', relatedPlayerId }) => {
      const index = REPORT_EVENTS.indexOf(type)
      if (index < 0) return []
      const team = clubId === homeClubId ? 0 : 1
      return [
        relatedPlayerId
          ? [minute, index, team, playerId, relatedPlayerId]
          : [minute, index, team, playerId],
      ]
    }),
    stats: REPORT_STATS.map((key) => round(stats[key] ?? 0, 2)),
    ...(suspensions?.length ? { suspensions } : {}),
  }
}

const emptySetup = (): TacticalSetup => ({
  formation: '4-3-3',
  style: 'balanced',
  instructions: [],
  lineup: [],
  substitutes: [],
})

function performancesOf(
  { lineup, bench, defending }: MatchReportSide,
  isHome: boolean,
  events: MatchEvent[],
  lastMinute: number,
): PlayerMatchPerformance[] {
  const played = [
    ...lineup.map(([id, , , rating]) => ({ id, rating })),
    ...bench.map(([id, rating]) => ({ id, rating })),
  ]
  return played.map(({ id, rating }, index) => {
    const own = events.filter(({ playerId }) => playerId === id)
    const count = (type: MatchEvent['type']) => own.filter((event) => event.type === type).length
    const came = own.find(({ type }) => type === 'substitution')?.minute ?? 0
    const left =
      events.find(({ type, relatedPlayerId }) => type === 'substitution' && relatedPlayerId === id)
        ?.minute ??
      own.find(({ type }) => type === 'red_card')?.minute ??
      lastMinute
    return {
      playerId: id,
      isHome,
      minutesPlayed: Math.max(1, left - came),
      goals: count('goal'),
      assists: events.filter(({ type, relatedPlayerId }) => type === 'goal' && relatedPlayerId === id)
        .length,
      yellowCards: count('yellow_card'),
      redCards: count('red_card'),
      injured: count('injury') > 0,
      ...(defending === undefined ? {} : { defending: unpackActions(defending, index) }),
      ...(rating === null ? {} : { rating }),
    }
  })
}

/** Puts a saved match and its report together again. */
export function withDetails(match: Match, report?: MatchReport): DetailedMatch {
  if (!report) {
    return {
      ...match,
      events: match.events ?? [],
      tactics: match.tactics ?? { home: emptySetup(), away: emptySetup() },
      stats: match.stats ?? emptyMatchStats(),
    }
  }
  const { homeClubId, awayClubId } = matchClubIds(match)
  const events = report.events.map(
    ([minute, type, side, playerId, relatedPlayerId]): MatchEvent => ({
      minute,
      type: REPORT_EVENTS[type]!,
      clubId: side === 0 ? homeClubId : awayClubId,
      description: '',
      ...(playerId ? { playerId } : {}),
      ...(relatedPlayerId ? { relatedPlayerId } : {}),
    }),
  )
  const lastMinute = match.result?.extraTime ? EXTRA_TIME_MINUTES : MATCH_MINUTES
  const setup = ({ formation, lineup, bench }: MatchReportSide): TacticalSetup => ({
    ...emptySetup(),
    formation,
    lineup: lineup.map(([playerId, position, slot]) => ({
      playerId,
      position,
      ...(slot === null ? {} : { slot }),
    })),
    substitutes: bench.map(([playerId]) => playerId),
  })
  return {
    ...match,
    events,
    tactics: { home: setup(report.home), away: setup(report.away) },
    stats: Object.fromEntries(
      // Older reports end before the newer stats
      REPORT_STATS.slice(0, report.stats.length).map((key, index) => [key, report.stats[index]]),
    ) as unknown as MatchStats,
    playerPerformances: [
      ...performancesOf(report.home, true, events, lastMinute),
      ...performancesOf(report.away, false, events, lastMinute),
    ],
    suspensions: report.suspensions ?? [],
  }
}
