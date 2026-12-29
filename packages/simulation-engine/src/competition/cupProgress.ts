import type {
  Club,
  Competition,
  InboxMessage,
  LocalizedParam,
  Match,
} from '@eleven/shared-types'
import { involvesClub, matchClubIds } from '../calendar/userMatch'
import { withArrivals, type FindCup } from './cupArrivals'
import { competitionMoney } from '../finance/currency'
import { dealPayments, payPrizes, phasePrizes, type PrizePayment } from '../finance/prizes'
import { hashSeed } from '../transfer/dates'
import { advanceCupRound, getCupStage } from './cup'
import { withTrophy } from './trophies'
import { clubRef, competitionRef, localized } from '../utils/localized'

/** Two weeks and three days: career dates fall on league days, and nobody plays twice in one day. */
const DAYS_UNTIL_NEXT_ROUND = 17
/** Shortest notice for a phase that has its own dates: the midweek after the league day. */
const MIN_DAYS_UNTIL_NEXT_PHASE = 3

export interface CupProgressInput {
  saveId: string
  playerClubId: string
  /** Current career date; the next round is scheduled from it. */
  date: string
  cup: Competition
  /** Matches of the cup, with the results just played. */
  matches: Match[]
  clubs: Club[]
  /** Other cups in progress, for the ones that send clubs to this. */
  findCup?: FindCup
}

export interface CupProgress {
  cup: Competition
  /** Played matches that gained a penalty shootout result. */
  updatedMatches: Match[]
  newMatches: Match[]
  /** Money earned in the phase that has just ended. */
  prizes: PrizePayment[]
  message?: InboxMessage
}

/** Draws the next cup round, or crowns the champion, once the current round is complete. */
export function progressCup(input: CupProgressInput): CupProgress | null {
  const { playerClubId, date } = input
  if (input.cup.type !== 'cup' || input.cup.championId) return null
  const cup = withArrivals(input.cup, input.findCup ?? (() => undefined), input.clubs)
  if (!cup) return null

  const daysAhead = (days: number) => {
    const day = new Date(date)
    day.setUTCDate(day.getUTCDate() + days)
    return day
  }
  const states = new Map(input.clubs.map((club) => [club.id, club.state]))
  const advance = advanceCupRound(
    cup,
    input.matches,
    daysAhead(DAYS_UNTIL_NEXT_ROUND),
    hashSeed(`${input.saveId}:${cup.id}:${cup.rounds.length}`),
    {
      earliestDate: daysAhead(MIN_DAYS_UNTIL_NEXT_PHASE),
      stateOf: (clubId) => states.get(clubId),
    },
  )
  if (!advance.ready) return null

  const updatedMatches = advance.updatedMatches ?? []
  const endedRound = cup.rounds.at(-1)!.number
  const prizes = phasePrizes(
    cup,
    endedRound,
    input.matches,
    localized('finances.entries.phasePrize', { cup: cup.name, phase: cupPhaseText(cup, endedRound) }),
  )
  const clubNames = new Map(input.clubs.map((club) => [club.id, club.name]))
  const nameOf = (clubId: string) => clubNames.get(clubId) ?? clubId
  const message = { clubId: playerClubId, date, category: 'competition' as const, read: false }

  if (advance.finished && advance.championId) {
    const { champion = 0, runnerUp = 0 } = cup.rules.prizes ?? {}
    const text = (key: string) => localized(`finances.entries.${key}`, { cup: cup.name })
    if (champion > 0) {
      prizes.push({ clubId: advance.championId, amount: competitionMoney(cup.rules, champion), text: text('championPrize') })
    }
    if (runnerUp > 0 && advance.runnerUpId) {
      prizes.push({ clubId: advance.runnerUpId, amount: competitionMoney(cup.rules, runnerUp), text: text('runnerUpPrize') })
    }
    prizes.push(...dealPayments(cup))
    return {
      cup: {
        ...cup,
        championId: advance.championId,
        ...(advance.runnerUpId ? { runnerUpId: advance.runnerUpId } : {}),
      },
      updatedMatches,
      newMatches: [],
      prizes,
      message: {
        ...message,
        id: `inbox_cup_champ_${cup.id}_${cup.seasonId}`,
        text: {
          title: localized('news.cupChampion.title', {
            cup: competitionRef(cup),
            club: clubRef({ id: advance.championId, name: nameOf(advance.championId) }),
          }),
          subtitle: localized('news.seasonOver', { season: cup.seasonId }),
        },
        actionRoute: '/game/competitions',
      },
    }
  }
  if (!advance.round || !advance.newMatches) return null

  const newMatches = advance.newMatches
  return {
    cup: {
      ...cup,
      rounds: [...cup.rounds, advance.round],
      ...(advance.phaseClubs ? { phaseClubs: advance.phaseClubs } : {}),
    },
    updatedMatches,
    newMatches,
    prizes,
    message: {
      ...message,
      id: `inbox_cup_draw_${cup.id}_r${advance.round.number}`,
      actionRoute: '/game/competitions',
      ...describeCupDraw(cup, advance.round.number, newMatches, playerClubId, nameOf),
    },
  }
}

/** Clubs that receive prizes or the title, with them. */
export function settleCup(
  clubs: Club[],
  { cup, prizes }: Pick<CupProgress, 'cup' | 'prizes'>,
  date: string,
): Club[] {
  const paid = payPrizes(clubs, prizes, date)
  const champion = [...paid, ...clubs].find(({ id }) => id === cup.championId)
  return champion
    ? [...paid.filter(({ id }) => id !== champion.id), withTrophy(champion, cup)]
    : paid
}

/** Name of a cup phase, and of its matchday, translated only when the text is displayed. */
export function cupPhaseText(cup: Competition, round: number, matchday?: number): LocalizedParam {
  const phase =
    cup.rules.cupPhases?.[round - 1]?.name ||
    ({
      text: localized(`competitions.stages.${getCupStage(cup, round)}`, { n: round }),
    } satisfies LocalizedParam)
  return matchday === undefined
    ? phase
    : { text: localized('competitions.stages.matchday', { phase, n: matchday }) }
}

/** Announces the groups, or the opponents of the club in a single table. */
function describeGroupDraw(
  matches: Match[],
  playerClubId: string,
  phase: { cup: LocalizedParam; phase: LocalizedParam },
  nameOf: (clubId: string) => string,
): InboxMessage['text'] {
  const own = matches.filter((match) => involvesClub(match, playerClubId))
  const opponents = new Set(
    own.map(({ homeClubId, awayClubId }) =>
      homeClubId === playerClubId ? awayClubId : homeClubId,
    ),
  )
  return {
    title: localized('news.cupPhaseDraw.title', phase),
    subtitle: localized('news.cupGroupDraw.subtitle', { count: matches.length }),
    body:
      own.length > 0
        ? localized('news.cupGroupDraw.body', {
            ...phase,
            opponents: { list: [...opponents].map((id) => clubRef({ id, name: nameOf(id) })) },
            date: { date: own.map(({ date }) => date).sort()[0]! },
          })
        : localized('news.cupPhaseDraw.bodyWithoutTie', phase),
  }
}

/** Text and ties of the message that announces a drawn cup phase. */
export function describeCupDraw(
  cup: Competition,
  roundNumber: number,
  matches: Match[],
  playerClubId: string,
  nameOf: (clubId: string) => string,
): Pick<InboxMessage, 'text' | 'cupTies'> {
  if (matches.some(({ matchday }) => matchday !== undefined)) {
    const phase = { cup: competitionRef(cup), phase: cupPhaseText(cup, roundNumber) }
    return { text: describeGroupDraw(matches, playerClubId, phase, nameOf) }
  }
  const openings = matches.filter((match) => match.leg !== 2)
  const cupTies = openings.map(matchClubIds)
  const count = openings.length
  const phase = { cup: competitionRef(cup), phase: cupPhaseText(cup, roundNumber) }
  const title = localized('news.cupPhaseDraw.title', phase)
  const userTie = openings.find((match) => involvesClub(match, playerClubId))

  if (!userTie) {
    return {
      cupTies,
      text: {
        title,
        subtitle: localized('news.cupDraw.subtitle', { count }),
        body: localized('news.cupPhaseDraw.bodyWithoutTie', phase),
      },
    }
  }

  const { homeClubId, awayClubId } = matchClubIds(userTie)
  const isHome = homeClubId === playerClubId
  const secondLeg = matches.find(
    (match) => match.leg === 2 && match.firstLegId === userTie.id,
  )
  const opponentId = isHome ? awayClubId : homeClubId
  const tie = {
    ...phase,
    opponent: clubRef({ id: opponentId, name: nameOf(opponentId) }),
    date: { date: userTie.date },
    ...(secondLeg ? { secondDate: { date: secondLeg.date } } : {}),
  }
  const ground = isHome ? 'Home' : 'Away'
  return {
    cupTies,
    text: {
      title,
      subtitle: localized('news.cupDraw.subtitleWithTie', { opponent: tie.opponent, count }),
      body: localized(`news.cupPhaseDraw.${secondLeg ? 'legs' : 'body'}${ground}`, tie),
    },
  }
}
