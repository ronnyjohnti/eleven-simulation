import type { Club, Competition, InboxMessage, Match } from '@eleven/shared-types'
import { involvesClub, matchClubIds } from '../calendar/userMatch'
import { hashSeed } from '../transfer/dates'
import { advanceCupRound } from './cup'

const DAYS_UNTIL_NEXT_ROUND = 14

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
        title: `${cup.name}: ${nameOf(advance.championId)} é campeão!`,
        subtitle: `Temporada ${cup.seasonId} encerrada`,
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
      ...describeDraw(cup.name, advance.round.number, newMatches, playerClubId, nameOf),
    },
  }
}

function describeDraw(
  cupName: string,
  roundNumber: number,
  matches: Match[],
  playerClubId: string,
  nameOf: (clubId: string) => string,
): Pick<InboxMessage, 'title' | 'subtitle' | 'body'> {
  const userTie = matches.find((match) => involvesClub(match, playerClubId))
  let subtitle = `${matches.length} confrontos definidos no mata-mata`
  let userTieText =
    'Seu clube não disputa partidas nesta fase ou já está classificado para a etapa seguinte.'

  if (userTie) {
    const { homeClubId, awayClubId } = matchClubIds(userTie)
    const isHome = homeClubId === playerClubId
    const opponentName = nameOf(isHome ? awayClubId : homeClubId)
    const formattedDate = new Date(userTie.date).toLocaleDateString([], {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    })
    subtitle = `Seu confronto: vs ${opponentName} (${matches.length} jogos)`
    userTieText = `CONFRONTO DO SEU CLUBE:\n${nameOf(playerClubId)} vs ${opponentName}\nMando: ${isHome ? 'Em casa (Mandante)' : 'Fora de casa (Visitante)'} • Data: ${formattedDate}`
  }

  const matchups = matches.map((match) => {
    const { homeClubId, awayClubId } = matchClubIds(match)
    return `${involvesClub(match, playerClubId) ? '⭐ ' : '• '}${nameOf(homeClubId)} vs ${nameOf(awayClubId)}`
  })

  return {
    title: `${cupName}: Fase ${roundNumber} sorteada`,
    subtitle,
    body: [
      `A diretoria de competições oficializou o sorteio dos confrontos da Fase ${roundNumber} da ${cupName}.`,
      '',
      userTieText,
      '',
      `TODOS OS CONFRONTOS SORTEADOS (${matches.length} jogos):`,
      ...matchups,
      '',
      'Acesse a tela de Competições para conferir o chaveamento completo do torneio.',
    ].join('\n'),
  }
}
