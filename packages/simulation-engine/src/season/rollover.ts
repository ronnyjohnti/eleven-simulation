import type {
  Competition,
  Match,
  Player,
  PlayerHistoryEntry,
  SeasonSnapshot,
} from '@eleven/shared-types'
import { generateLeagueCalendar } from '../calendar'
import { seasonCompetitionId } from '../competition/currentSeason'
import { lastMatchDate, seasonOf } from '../competition/seasonDates'
import { calculateStandings } from '../competition/standings'
import { withMarketValue } from '../transfer/valuation'

export function isSeasonComplete(matches: Match[]): boolean {
  return matches.length > 0 && matches.every((match) => match.status === 'simulated' && match.result)
}

interface PlayerSeasonTally {
  appearances: number
  goals: number
  assists: number
  ratingSum: number
  ratingCount: number
}

function collectPlayerSeasonTallies(
  matches: Match[],
  players: Player[],
): Map<string, PlayerSeasonTally> {
  const tallies = new Map<string, PlayerSeasonTally>()
  const ensure = (playerId: string): PlayerSeasonTally => {
    const existing = tallies.get(playerId)
    if (existing) return existing
    const fresh: PlayerSeasonTally = {
      appearances: 0,
      goals: 0,
      assists: 0,
      ratingSum: 0,
      ratingCount: 0,
    }
    tallies.set(playerId, fresh)
    return fresh
  }

  const playersByClub = new Map<string, Player[]>()
  for (const player of players) {
    if (!player.clubId) continue
    const list = playersByClub.get(player.clubId) ?? []
    list.push(player)
    playersByClub.set(player.clubId, list)
  }

  for (const match of matches) {
    if (match.status !== 'simulated') continue

    const participantIds = new Set<string>()
    for (const clubId of [match.homeClubId, match.awayClubId]) {
      const lineupEntries =
        clubId === match.homeClubId ? match.tactics?.home?.lineup : match.tactics?.away?.lineup
      if (lineupEntries && lineupEntries.length > 0) {
        for (const entry of lineupEntries) {
          const id = entry.playerId ?? entry.player?.id
          if (id) participantIds.add(id)
        }
      } else {
        for (const player of (playersByClub.get(clubId) ?? []).slice(0, 11)) {
          participantIds.add(player.id)
        }
      }
    }

    for (const playerId of participantIds) {
      const entry = ensure(playerId)
      entry.appearances += 1
      entry.ratingSum += 6.5
      entry.ratingCount += 1
    }

    for (const event of match.events ?? []) {
      if (event.type === 'goal' && event.playerId) {
        const scorer = ensure(event.playerId)
        scorer.goals += 1
        scorer.ratingSum += 0.7
        if (event.relatedPlayerId) {
          const assister = ensure(event.relatedPlayerId)
          assister.assists += 1
          assister.ratingSum += 0.4
        }
      } else if (event.type === 'substitution' && event.playerId) {
        const subOn = ensure(event.playerId)
        if (!participantIds.has(event.playerId)) {
          subOn.appearances += 1
          subOn.ratingSum += 6.2
          subOn.ratingCount += 1
        }
      }
    }
  }

  return tallies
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

  const tallies = collectPlayerSeasonTallies(matches, players)
  let topScorerId: string | undefined
  let topGoals = 0
  let topAssistsId: string | undefined
  let topAssists = 0
  let mvpId: string | undefined
  let bestAvg = 0

  for (const [playerId, tally] of tallies.entries()) {
    if (tally.goals > topGoals) {
      topGoals = tally.goals
      topScorerId = playerId
    }
    if (tally.assists > topAssists) {
      topAssists = tally.assists
      topAssistsId = playerId
    }
    if (tally.appearances > 0 && tally.ratingCount > 0) {
      const avg = tally.ratingSum / tally.ratingCount
      if (avg > bestAvg) {
        bestAvg = avg
        mvpId = playerId
      }
    }
  }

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
  matches: Match[],
  seasonId: string,
  nextSeasonStartDate: string,
  /** Competitions that ended, whose cards no longer count. */
  endedIds: string[],
): Player[] {
  const tallies = collectPlayerSeasonTallies(matches, players)
  const nextYear = new Date(nextSeasonStartDate).getUTCFullYear()
  const fallbackContract = `${nextYear + 1}-12-31T00:00:00.000Z`

  return players.map((player) => {
    const tally = tallies.get(player.id)
    const alreadyRecorded = player.history.some((item) => item.seasonId === seasonId)
    let nextHistory = player.history

    if (!alreadyRecorded && tally && tally.appearances > 0 && player.clubId) {
      const entry: PlayerHistoryEntry = {
        seasonId,
        clubId: player.clubId,
        appearances: tally.appearances,
        goals: tally.goals,
        assists: tally.assists,
        averageRating: Number(
          Math.min(10, tally.ratingSum / Math.max(1, tally.ratingCount)).toFixed(2),
        ),
      }
      nextHistory = [...player.history, entry]
    }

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
      history: nextHistory,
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
        events: [],
        tactics: {
          home: { formation: '4-3-3', style: 'balanced', instructions: [], lineup: [], substitutes: [] },
          away: { formation: '4-3-3', style: 'balanced', instructions: [], lineup: [], substitutes: [] },
        },
        stats: {
          homePossession: 50,
          awayPossession: 50,
          homeShots: 0,
          awayShots: 0,
          homeShotsOnTarget: 0,
          awayShotsOnTarget: 0,
          homeFouls: 0,
          awayFouls: 0,
          homeYellowCards: 0,
          awayYellowCards: 0,
          homeRedCards: 0,
          awayRedCards: 0,
          homexG: 0,
          awayxG: 0,
        },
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
