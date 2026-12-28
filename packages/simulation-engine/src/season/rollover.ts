import type {
  Competition,
  Match,
  Player,
  SeasonSnapshot,
} from '@eleven/shared-types'
import { generateLeagueCalendar } from '../calendar'
import { seasonCompetitionId } from '../competition/currentSeason'
import { lastMatchDate, seasonOf } from '../competition/seasonDates'
import { calculateStandings } from '../competition/standings'
import { competitionAwards } from './playerRecords'
import { withMarketValue } from '../transfer/valuation'

export function isSeasonComplete(matches: Match[]): boolean {
  return matches.length > 0 && matches.every((match) => match.status === 'simulated' && match.result)
}

export function buildSeasonSnapshot(
  competition: Competition,
  matches: Match[],
  players: Player[],
  createdAt: string,
): SeasonSnapshot {
  const standings =
    competition.standings && competition.standings.length > 0
      ? competition.standings
      : calculateStandings(matches, competition.clubIds, competition.rules.pointsForWin)

  const championId = standings[0]?.clubId ?? ''
  const relegationSpots = Math.max(0, competition.rules.relegationSpots ?? 0)
  const relegatedIds =
    relegationSpots > 0 ? standings.slice(-relegationSpots).map((row) => row.clubId) : []

  const winners = new Map(
    [...competitionAwards(competition, players)].flatMap(([playerId, awards]) =>
      awards.map(({ type }) => [type, playerId] as const),
    ),
  )
  const mvpId = winners.get('mvp')
  const topScorerId = winners.get('topScorer')
  const topAssistsId = winners.get('topAssists')

  const parsedYear = Number.parseInt(competition.seasonId, 10)
  const year = Number.isFinite(parsedYear) ? parsedYear : new Date(createdAt).getUTCFullYear()

  return {
    seasonId: competition.seasonId,
    year,
    createdAt,
    summary: {
      championId,
      relegatedIds,
      promotedIds: [],
      ...(topScorerId ? { topScorerId } : {}),
      ...(topAssistsId ? { topAssistsId } : {}),
      ...(mvpId ? { mvpId } : {}),
    },
  }
}

const withoutCompetitions = (discipline: Player['discipline'] = {}, ids: string[]) =>
  Object.fromEntries(Object.entries(discipline).filter(([id]) => !ids.includes(id)))

export function rolloverPlayersForNewSeason(
  players: Player[],
  nextSeasonStartDate: string,
  /** Competitions that ended, whose cards no longer count. */
  endedIds: string[],
): Player[] {
  const nextYear = new Date(nextSeasonStartDate).getUTCFullYear()
  const fallbackContract = `${nextYear + 1}-12-31T00:00:00.000Z`

  return players.map((player) => {
    const contractExpired = Date.parse(player.contractUntil) < Date.parse(nextSeasonStartDate)

    return withMarketValue({
      ...player,
      age: player.age + 1,
      agedAt: nextSeasonStartDate,
      fitness: 95,
      morale: Math.max(60, player.morale),
      injuryMatchesRemaining: 0,
      discipline: withoutCompetitions(player.discipline, endedIds),
      contractUntil: contractExpired ? fallbackContract : player.contractUntil,
    })
  })
}

export function createNextSeasonCompetition(
  previousCompetition: Competition,
  nextYear: number,
  startDate: Date,
): { competition: Competition; matches: Match[] } {
  const nextSeasonId = String(nextYear)
  const nextCompetitionId = seasonCompetitionId(previousCompetition.id, nextYear)
  const calendar = generateLeagueCalendar(
    previousCompetition.clubIds,
    startDate,
    previousCompetition.rules.turns,
    lastMatchDate(seasonOf(previousCompetition), nextYear),
  )

  const matches: Match[] = []
  const rounds = calendar.map((round) => {
    const roundMatchIds: string[] = []
    round.matches.forEach((m, index) => {
      const id = `${nextCompetitionId}_r${round.number}_m${index + 1}`
      roundMatchIds.push(id)
      matches.push({
        id,
        competitionId: nextCompetitionId,
        round: round.number,
        homeClubId: m.homeClubId,
        awayClubId: m.awayClubId,
        date: m.date,
        status: 'scheduled',
        seed: (nextYear * 1009 + round.number * 37 + index) >>> 0,
      })
    })
    return {
      number: round.number,
      matchIds: roundMatchIds,
    }
  })

  const competition: Competition = {
    ...previousCompetition,
    id: nextCompetitionId,
    seasonId: nextSeasonId,
    rounds,
    standings: calculateStandings([], previousCompetition.clubIds, previousCompetition.rules.pointsForWin),
  }

  return { competition, matches }
}
