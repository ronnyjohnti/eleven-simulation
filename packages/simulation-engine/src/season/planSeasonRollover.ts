import type {
  Club,
  Competition,
  InboxMessage,
  Match,
  Player,
  Save,
  SeasonSnapshot,
  Standing,
} from '@eleven/shared-types'
import {
  buildSeasonSnapshot,
  createNextSeasonCompetition,
  rolloverPlayersForNewSeason,
} from './rollover'
import { applyPromotionRelegation } from '../competition/season'
import {
  baseCompetitionId,
  currentSeasonCompetitions,
  seasonCompetitionId,
} from '../competition/currentSeason'
import { calculateStandings } from '../competition/standings'
import { generateCupDraw } from '../competition/cup'
import { generateYouthIntake } from '../youth/academy'
import { hashSeed } from '../transfer/dates'
import { MAX_YOUTH_PLAYERS } from '../constants'
import { localized } from '../utils/localized'

export interface SeasonRolloverSnapshot {
  saveId: string
  playerClubId: string
  currentDate: string // ISO date
  careerMode?: Save['careerMode']
  activeCompetition: Competition
  competitions: Competition[]
  clubs: Club[]
  players: Player[]
  matches: Match[]
  existingYouthCount: number
}

export interface SeasonRolloverPatch {
  nextYear: number
  nextStartDate: string
  seasonSnapshot: SeasonSnapshot
  rolledPlayers: Player[]
  updatedClubs: Club[]
  nextCompetitions: Competition[]
  nextMatches: Match[]
  newYouth: Player[]
  seasonInbox: InboxMessage[]
}

interface LeagueMove {
  upper: Competition
  lower: Competition
  promotedIds: string[]
  relegatedIds: string[]
}

function leagueTier(league: Competition): number {
  return league.tier ?? ((league.rules.promotionSpots ?? 0) > 0 ? 2 : 1)
}

export interface LeagueTierPair {
  upper: Competition
  lower: Competition
  /** Clubs that swap places between both leagues at the end of the season. */
  spots: number
}

/** Pairs each league with the next tier of its own country. Leagues without one swap no clubs. */
export function pairLeagueTiers(leagues: Competition[]): LeagueTierPair[] {
  return leagues.flatMap((upper) => {
    const lower = leagues
      .filter((l) => l.country === upper.country && leagueTier(l) > leagueTier(upper))
      .sort((a, b) => leagueTier(a) - leagueTier(b))[0]
    if (!lower) return []

    const spots = Math.min(upper.rules.relegationSpots ?? 0, lower.rules.promotionSpots ?? 0)
    return spots > 0 ? [{ upper, lower, spots }] : []
  })
}

function planLeagueMoves(
  leagues: Competition[],
  standingsByLeague: Map<string, Standing[]>,
): LeagueMove[] {
  return pairLeagueTiers(leagues).map(({ upper, lower, spots }) => {
    const { promotedIds, relegatedIds } = applyPromotionRelegation(
      standingsByLeague.get(upper.id) ?? [],
      standingsByLeague.get(lower.id) ?? [],
      spots,
      spots,
    )
    return { upper, lower, promotedIds, relegatedIds }
  })
}

/**
 * Pure season rollover planner (Functional Core).
 * Computes snapshot stats, promotion/relegation, player rollover, youth intake,
 * cup draw, and next season calendar fixtures.
 */
export function planSeasonRollover(snapshot: SeasonRolloverSnapshot): SeasonRolloverPatch {
  const compMatches = snapshot.matches.filter(
    (m) => m.competitionId === snapshot.activeCompetition.id,
  )

  const seasonSnapshot = buildSeasonSnapshot(
    snapshot.activeCompetition,
    compMatches,
    snapshot.players,
    snapshot.currentDate,
  )

  const nextYear = seasonSnapshot.year + 1
  const nextStartDate = new Date(Date.UTC(nextYear, 0, 5)).toISOString()

  const rolledPlayers = rolloverPlayersForNewSeason(
    snapshot.players,
    compMatches,
    snapshot.activeCompetition.seasonId,
    nextStartDate,
  )

  const clubsById = new Map(snapshot.clubs.map((c) => [c.id, { ...c }]))
  const updatedClubsList: Club[] = []
  const clubIdsOverride = new Map<string, string[]>()
  const seasonInbox: InboxMessage[] = []

  // Promotion & relegation between consecutive tiers of the same country
  const competitions = currentSeasonCompetitions(snapshot.competitions)
  const leagues = competitions.filter((c) => c.type === 'league')
  const standingsByLeague = new Map(
    leagues.map((league) => [
      league.id,
      calculateStandings(
        snapshot.matches.filter((m) => m.competitionId === league.id),
        league.clubIds,
        league.rules.pointsForWin,
      ),
    ]),
  )
  const moves = planLeagueMoves(leagues, standingsByLeague)

  for (const league of leagues) {
    const leaving = new Set(
      moves.flatMap((move) => [
        ...(move.upper.id === league.id ? move.relegatedIds : []),
        ...(move.lower.id === league.id ? move.promotedIds : []),
      ]),
    )
    const arriving = moves.flatMap((move) => [
      ...(move.upper.id === league.id ? move.promotedIds : []),
      ...(move.lower.id === league.id ? move.relegatedIds : []),
    ])
    clubIdsOverride.set(league.id, [
      ...league.clubIds.filter((id) => !leaving.has(id)),
      ...arriving,
    ])
    for (const clubId of arriving) {
      const club = clubsById.get(clubId)
      if (!club) continue
      const movedClub: Club = { ...club, competitionId: baseCompetitionId(league.id) }
      clubsById.set(clubId, movedClub)
      updatedClubsList.push(movedClub)
    }
  }

  const activeLeague = leagues.find((l) => l.id === snapshot.activeCompetition.id)
  const topLeague = activeLeague
    ? leagues
        .filter((l) => l.country === activeLeague.country)
        .sort((x, y) => leagueTier(x) - leagueTier(y))[0]
    : undefined

  if (topLeague) {
    const topMove = moves.find((move) => move.upper.id === topLeague.id)
    const championId = standingsByLeague.get(topLeague.id)?.[0]?.clubId ?? ''
    const champName = clubsById.get(championId)?.name ?? championId
    const promotedNames = (topMove?.promotedIds ?? [])
      .map((id) => clubsById.get(id)?.shortName ?? id)
      .join(', ')
    const relegatedNames = (topMove?.relegatedIds ?? [])
      .map((id) => clubsById.get(id)?.shortName ?? id)
      .join(', ')

    seasonInbox.push({
      id: `inbox_season_${nextYear}`,
      clubId: snapshot.playerClubId,
      date: nextStartDate,
      category: 'competition',
      text: {
        title: localized('news.seasonEnd.title', {
          season: seasonSnapshot.year,
          club: champName,
          league: topLeague.name,
        }),
        subtitle: topMove
          ? localized('news.seasonEnd.subtitle', {
              promoted: promotedNames,
              relegated: relegatedNames,
            })
          : localized('news.seasonOver', { season: seasonSnapshot.year }),
      },
      read: false,
      actionRoute: '/game/standings',
    })

    // Award trophies ensuring promoted clubs retain their updated competitionId
    const awardTrophy = (clubId: string, compId: string, compTitle: string) => {
      const existingIdx = updatedClubsList.findIndex((c) => c.id === clubId)
      const baseClub = existingIdx >= 0 ? updatedClubsList[existingIdx]! : clubsById.get(clubId)
      if (!baseClub) return

      const currentTrophies = baseClub.trophies ? [...baseClub.trophies] : []
      currentTrophies.push({
        id: `trophy_${compId}_${seasonSnapshot.year}`,
        competitionId: compId,
        name: compTitle,
        year: seasonSnapshot.year,
      })
      const updatedClub: Club = { ...baseClub, trophies: currentTrophies }
      clubsById.set(clubId, updatedClub)
      if (existingIdx >= 0) {
        updatedClubsList[existingIdx] = updatedClub
      } else {
        updatedClubsList.push(updatedClub)
      }
    }

    for (const league of leagues) {
      const leagueChampionId = standingsByLeague.get(league.id)?.[0]?.clubId
      if (leagueChampionId) awardTrophy(leagueChampionId, league.id, league.name)
    }
    const cupCompFound = competitions.find((c) => c.type === 'cup' && c.championId)
    if (cupCompFound?.championId) {
      awardTrophy(cupCompFound.championId, cupCompFound.id, cupCompFound.name)
    }

    // Season awards gala news
    const allPlayersMap = new Map(snapshot.players.map((p) => [p.id, p]))
    const topScorerPlayer = seasonSnapshot.summary.topScorerId
      ? allPlayersMap.get(seasonSnapshot.summary.topScorerId)
      : null
    const topAssisterPlayer = seasonSnapshot.summary.topAssistsId
      ? allPlayersMap.get(seasonSnapshot.summary.topAssistsId)
      : null
    const mvpPlayer = seasonSnapshot.summary.mvpId
      ? allPlayersMap.get(seasonSnapshot.summary.mvpId)
      : null

    const nameWithClub = (player: Player | null | undefined): string => {
      if (!player) return '—'
      const clubName = player.clubId ? clubsById.get(player.clubId)?.shortName : undefined
      return clubName ? `${player.name} (${clubName})` : player.name
    }

    seasonInbox.push({
      id: `inbox_awards_${nextYear}`,
      clubId: snapshot.playerClubId,
      date: nextStartDate,
      category: 'competition',
      text: {
        title: localized('news.awards.title', { season: seasonSnapshot.year }),
        subtitle: localized('news.awards.subtitle', {
          mvp: mvpPlayer?.name ?? '—',
          scorer: topScorerPlayer?.name ?? '—',
        }),
        body: localized('news.awards.body', {
          season: seasonSnapshot.year,
          mvp: nameWithClub(mvpPlayer),
          scorer: nameWithClub(topScorerPlayer),
          assister: nameWithClub(topAssisterPlayer),
        }),
      },
      read: false,
      actionRoute: '/game/history',
    })
  }

  // Generate next season league competitions and fixtures
  const nextCompetitions: Competition[] = []
  const nextMatches: Match[] = []
  for (const lg of leagues) {
    const updatedClubIds = clubIdsOverride.get(lg.id) ?? lg.clubIds
    const { competition: nextComp, matches: lgMatches } = createNextSeasonCompetition(
      { ...lg, clubIds: updatedClubIds },
      nextYear,
      new Date(nextStartDate),
    )
    nextCompetitions.push(nextComp)
    nextMatches.push(...lgMatches)
  }

  // Generate next season cup competition and draw
  const cupComp = competitions.find((c) => c.type === 'cup')
  if (cupComp) {
    const nextCupId = seasonCompetitionId(cupComp.id, nextYear)
    const cupStart = new Date(nextStartDate)
    cupStart.setUTCDate(cupStart.getUTCDate() + 3)
    const relevantClubIds = snapshot.clubs
      .filter(
        (c) =>
          (c.countryCode && c.countryCode === cupComp.country) || cupComp.clubIds.includes(c.id),
      )
      .sort((a, b) => b.reputation - a.reputation)
      .map((c) => c.id)

    const cupDraw = generateCupDraw(
      relevantClubIds.length >= 2 ? relevantClubIds : cupComp.clubIds,
      cupStart,
      nextYear * 100 + 1,
      1,
      nextCupId,
    )
    const cupRest = { ...cupComp }
    delete cupRest.championId
    nextCompetitions.push({
      ...cupRest,
      id: nextCupId,
      seasonId: String(nextYear),
      clubIds: relevantClubIds.length >= 2 ? relevantClubIds : cupComp.clubIds,
      rounds: [cupDraw.round],
    })
    nextMatches.push(...cupDraw.matches)
  }

  // Generate youth intake
  const playerClub = clubsById.get(snapshot.playerClubId)
  const slots = Math.max(0, MAX_YOUTH_PLAYERS - snapshot.existingYouthCount)
  const newYouth =
    slots > 0
      ? generateYouthIntake(
          snapshot.playerClubId,
          playerClub?.youthAcademy.level ?? 1,
          hashSeed(`${snapshot.saveId}:${snapshot.playerClubId}:youth:${nextYear}`),
        ).slice(0, slots)
      : []

  return {
    nextYear,
    nextStartDate,
    seasonSnapshot,
    rolledPlayers,
    updatedClubs: updatedClubsList,
    nextCompetitions,
    nextMatches,
    newYouth,
    seasonInbox,
  }
}
