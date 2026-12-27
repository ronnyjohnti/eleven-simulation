import type { Club, Competition, Match, Player } from '@eleven/shared-types'
import { groupSquads, playComputerMatch } from '../calendar/playMatch'
import { progressCup } from '../competition/cupProgress'
import { alignToCareerWeek } from '../competition/seasonDates'
import { calculateStandings } from '../competition/standings'
import { withTrophy } from '../competition/trophies'
import { advanceDateByDaysUtc } from '../utils/date'

export interface PastWorld {
  competitions: Competition[]
  matches: Match[]
  clubs: Club[]
  players: Player[]
}

/**
 * Plays what came before a career that begins with some competitions already in progress. Players
 * keep their numbers and cards, but start rested: nobody saw those weeks.
 */
export function playPast(
  world: PastWorld,
  { saveId, playerClubId, date }: { saveId: string; playerClubId: string; date: string },
): PastWorld {
  const matches = new Map(world.matches.map((match) => [match.id, match]))
  const competitions = new Map(world.competitions.map((item) => [item.id, item]))
  const clubs = new Map(world.clubs.map((club) => [club.id, club]))
  const playersById = new Map(world.players.map((player) => [player.id, player]))
  const squads = groupSquads(world.players)
  const pastMatches = () =>
    [...matches.values()].filter((match) => match.status === 'scheduled' && match.date < date)

  const first = pastMatches().reduce((min, match) => (match.date < min ? match.date : min), date)
  let week = alignToCareerWeek(new Date(first), date).toISOString()
  if (week > first) week = advanceDateByDaysUtc(week, -7)
  const touched = new Set<string>()

  while (week < date) {
    const weekEnd = advanceDateByDaysUtc(week, 7)
    const due = pastMatches()
      .filter((match) => match.date < weekEnd)
      .sort((a, b) => a.date.localeCompare(b.date))
    for (const match of due) {
      const played = playComputerMatch(match, {
        playersById,
        squads,
        competition: competitions.get(match.competitionId),
        firstLeg: matches.get(match.firstLegId ?? ''),
      })
      matches.set(match.id, played.match)
      touched.add(match.competitionId)
      for (const player of played.players) {
        playersById.set(player.id, {
          ...playersById.get(player.id)!,
          history: player.history,
          ...(player.discipline ? { discipline: player.discipline } : {}),
        })
      }
    }
    for (const cup of competitions.values()) {
      if (cup.type !== 'cup' || cup.championId) continue
      const progress = progressCup({
        saveId,
        playerClubId,
        date: weekEnd,
        cup,
        matches: [...matches.values()].filter((match) => match.competitionId === cup.id),
        clubs: [...clubs.values()],
        findCup: (id) => {
          const found = competitions.get(id)
          return (
            found && {
              cup: found,
              matches: [...matches.values()].filter((match) => match.competitionId === id),
            }
          )
        },
      })
      if (!progress) continue
      for (const match of [...progress.updatedMatches, ...progress.newMatches]) {
        matches.set(match.id, match)
      }
      competitions.set(cup.id, progress.cup)
      const champion = clubs.get(progress.cup.championId ?? '')
      if (champion) clubs.set(champion.id, withTrophy(champion, progress.cup))
    }
    week = weekEnd
  }

  for (const id of touched) {
    const competition = competitions.get(id)
    if (competition?.type !== 'league') continue
    competitions.set(id, {
      ...competition,
      standings: calculateStandings(
        [...matches.values()].filter((match) => match.competitionId === id),
        competition.clubIds,
        competition.rules.pointsForWin,
      ),
    })
  }
  return {
    competitions: [...competitions.values()],
    matches: [...matches.values()],
    clubs: [...clubs.values()],
    players: [...playersById.values()],
  }
}
