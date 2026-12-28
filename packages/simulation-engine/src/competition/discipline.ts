import type {
  Competition,
  DisciplineRules,
  Match,
  MatchSuspension,
  Player,
  PlayerDiscipline,
  PlayerMatchPerformance,
} from '@eleven/shared-types'
import { isFriendly } from '../calendar/friendlies'
import { baseCompetitionId } from './currentSeason'

const everyYellows = (count: number): DisciplineRules => ({
  yellowCardBans: [{ yellowCards: count, matches: 1 }],
  repeatEvery: count,
})

const DEFAULT_RULES = everyYellows(5)

/** Yellow card rules of each competition, following its real regulations. */
const RULES_BY_COMPETITION: Record<string, DisciplineRules> = {
  'br-serie-a': everyYellows(3),
  'br-serie-b': everyYellows(3),
  'br-copa': { ...everyYellows(3), clearYellowsAfterRound: [4, 7] },
  'eng-premier-league': {
    yellowCardBans: [
      { yellowCards: 5, matches: 1, untilRound: 19 },
      { yellowCards: 10, matches: 2, untilRound: 32 },
      { yellowCards: 15, matches: 3 },
    ],
  },
  'esp-la-liga': everyYellows(5),
  'ita-serie-a': {
    yellowCardBans: [5, 10, 14, 17, 19].map((yellowCards) => ({ yellowCards, matches: 1 })),
    repeatEvery: 1,
  },
  'ger-bundesliga': everyYellows(5),
  'fra-ligue-1': everyYellows(5),
  'arg-primera': everyYellows(5),
}

/** Rules set on the competition itself win; saves created before them use the known ones. */
export function getDisciplineRules(
  competitionId: string,
  competition?: Pick<Competition, 'rules'> | null,
): DisciplineRules {
  return (
    competition?.rules.discipline ??
    RULES_BY_COMPETITION[baseCompetitionId(competitionId)] ??
    DEFAULT_RULES
  )
}

/** Matches a player misses for reaching this many yellow cards in this round. */
function yellowCardBan(rules: DisciplineRules, yellowCards: number, round: number): number {
  const step = rules.yellowCardBans.find((ban) => ban.yellowCards === yellowCards)
  if (step) return round <= (step.untilRound ?? Infinity) ? step.matches : 0

  const last = rules.yellowCardBans.at(-1)?.yellowCards ?? 0
  return rules.repeatEvery && yellowCards > last && (yellowCards - last) % rules.repeatEvery === 0
    ? 1
    : 0
}

export function getSuspension(player: Player, competitionId: string): number {
  return player.discipline?.[competitionId]?.suspensionMatchesRemaining ?? 0
}

/** Whether the next yellow card in the competition suspends the player. */
export function isOneYellowFromBan(
  player: Player,
  competitionId: string,
  round: number,
  rules: DisciplineRules,
): boolean {
  const yellowCards = player.discipline?.[competitionId]?.yellowCards ?? 0
  return yellowCards > 0 && yellowCardBan(rules, yellowCards + 1, round) > 0
}

type Cards = Pick<PlayerMatchPerformance, 'yellowCards' | 'redCards'>

function cardBans(yellowCardsBefore: number, cards: Cards, round: number, rules: DisciplineRules) {
  // Two yellows in a match are a sending-off and do not count towards the total
  const countedYellows = cards.yellowCards === 1 ? 1 : 0
  const yellowCards = yellowCardsBefore + countedYellows
  return {
    yellowCards,
    sendingOff: cards.redCards > 0 || cards.yellowCards >= 2 ? 1 : 0,
    accumulation: countedYellows ? yellowCardBan(rules, yellowCards, round) : 0,
  }
}

export function clearsYellowsAfter(rules: DisciplineRules, round: number): boolean {
  return [rules.clearYellowsAfterRound ?? []].flat().includes(round)
}

/**
 * A player's record after their club plays: serves one match and adds the new cards.
 * `isRoundOver` is false after the first leg of a tie.
 */
export function updateDiscipline(
  record: PlayerDiscipline | undefined,
  cards: Cards | undefined,
  round: number,
  rules: DisciplineRules,
  isRoundOver = true,
): PlayerDiscipline {
  const bans = cardBans(
    record?.yellowCards ?? 0,
    cards ?? { yellowCards: 0, redCards: 0 },
    round,
    rules,
  )
  return {
    yellowCards: isRoundOver && clearsYellowsAfter(rules, round) ? 0 : bans.yellowCards,
    suspensionMatchesRemaining:
      Math.max(0, (record?.suspensionMatchesRemaining ?? 0) - 1) +
      bans.sendingOff +
      bans.accumulation,
  }
}

/** Suspensions caused by a match. `players` must hold their records from before it. */
export function getMatchSuspensions(
  match: Pick<Match, 'competitionId' | 'round' | 'events'>,
  performances: PlayerMatchPerformance[],
  players: Player[],
  rules: DisciplineRules,
): MatchSuspension[] {
  if (isFriendly(match)) return []
  const playersById = new Map(players.map((player) => [player.id, player]))
  return performances.flatMap((performance) => {
    const { playerId } = performance
    const player = playersById.get(playerId)
    const { sendingOff, accumulation } = cardBans(
      player?.discipline?.[match.competitionId]?.yellowCards ?? 0,
      performance,
      match.round,
      rules,
    )
    if (sendingOff + accumulation === 0) return []
    return [
      {
        playerId,
        clubId:
          player?.clubId ?? match.events?.find((event) => event.playerId === playerId)?.clubId ?? '',
        matches: sendingOff + accumulation,
        reason: sendingOff > 0 ? ('red_card' as const) : ('yellow_cards' as const),
      },
    ]
  })
}
