import type { Club, Competition, InboxMessage, Match } from '@eleven/shared-types'
import { involvesClub, matchClubIds } from '../calendar/userMatch'
import { hashSeed } from '../transfer/dates'
import { advanceCupRound } from './cup'
import { localized } from '../utils/localized'

/** Two weeks and three days: career dates fall on league days, and nobody plays twice in one day. */
const DAYS_UNTIL_NEXT_ROUND = 17

export interface CupProgressInput {
  saveId: string
  playerClubId: string
  /** Current career date; the next round is scheduled from it. */
  date: string
  cup: Competition
  /** Matches of the cup, with the results just played. */
  matches: Match[]
  clubs: Club[]
}

export interface CupProgress {
  cup: Competition
  /** Played matches that gained a penalty shootout result. */
  updatedMatches: Match[]
  newMatches: Match[]
  message?: InboxMessage
}

/** Draws the next cup round, or crowns the champion, once the current round is complete. */
export function progressCup(input: CupProgressInput): CupProgress | null {
  const { cup, playerClubId, date } = input
  if (cup.type !== 'cup' || cup.championId) return null

  const nextCupDate = new Date(date)
  nextCupDate.setUTCDate(nextCupDate.getUTCDate() + DAYS_UNTIL_NEXT_ROUND)
  const advance = advanceCupRound(
    cup,
    input.matches,
    nextCupDate,
    hashSeed(`${input.saveId}:${cup.id}:${cup.rounds.length}`),
  )
  if (!advance.ready) return null

  const updatedMatches = advance.updatedMatches ?? []
  const clubNames = new Map(input.clubs.map((club) => [club.id, club.name]))
  const nameOf = (clubId: string) => clubNames.get(clubId) ?? clubId
  const message = { clubId: playerClubId, date, category: 'competition' as const, read: false }

  if (advance.finished && advance.championId) {
    return {
      cup: { ...cup, championId: advance.championId },
      updatedMatches,
      newMatches: [],
      message: {
        ...message,
        id: `inbox_cup_champ_${cup.id}_${cup.seasonId}`,
        text: {
          title: localized('news.cupChampion.title', {
            cup: cup.name,
            club: nameOf(advance.championId),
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
    cup: { ...cup, rounds: [...cup.rounds, advance.round] },
    updatedMatches,
    newMatches,
    message: {
      ...message,
      id: `inbox_cup_draw_${cup.id}_r${advance.round.number}`,
      actionRoute: '/game/competitions',
      ...describeCupDraw(cup.name, advance.round.number, newMatches, playerClubId, nameOf),
    },
  }
}

/** Text and ties of the message that announces a drawn cup round. */
export function describeCupDraw(
  cupName: string,
  roundNumber: number,
  matches: Match[],
  playerClubId: string,
  nameOf: (clubId: string) => string,
): Pick<InboxMessage, 'text' | 'cupTies'> {
  const userTie = matches.find((match) => involvesClub(match, playerClubId))
  const round = { cup: cupName, round: roundNumber }
  const cupTies = matches.map(matchClubIds)
  const title = localized('news.cupDraw.title', round)

  if (!userTie) {
    return {
      cupTies,
      text: {
        title,
        subtitle: localized('news.cupDraw.subtitle', { count: matches.length }),
        body: localized('news.cupDraw.bodyWithoutTie', round),
      },
    }
  }

  const { homeClubId, awayClubId } = matchClubIds(userTie)
  const isHome = homeClubId === playerClubId
  const tie = {
    ...round,
    opponent: nameOf(isHome ? awayClubId : homeClubId),
    date: { date: userTie.date },
  }
  return {
    cupTies,
    text: {
      title,
      subtitle: localized('news.cupDraw.subtitleWithTie', {
        opponent: tie.opponent,
        count: matches.length,
      }),
      body: isHome
        ? localized('news.cupDraw.bodyHome', tie)
        : localized('news.cupDraw.bodyAway', tie),
    },
  }
}
