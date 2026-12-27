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
import { leaguePrizes, payPrizes } from '../finance/prizes'
import {
  createCupEdition,
  cupStartDate,
  inDrawOrder,
  nextCupFormat,
} from '../competition/cupEdition'
import { ageAcademy, mostNotable, pickRetirements, renewSquad, retirePlayer } from './squadRenewal'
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
  youthPlayers: Player[]
}

export interface SeasonRolloverPatch {
  nextYear: number
  nextStartDate: string
  seasonSnapshot: SeasonSnapshot
  rolledPlayers: Player[]
  updatedClubs: Club[]
  nextCompetitions: Competition[]
  nextMatches: Match[]
  /** Players of the managed club's academy in the new season. */
  youthPlayers: Player[]
  /** Who got too old for the academy without being promoted. */
  leavingYouthIds: string[]
  retiredIds: string[]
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

interface RenewedSquads {
  rolledPlayers: Player[]
  clubs: Club[]
  /** Everyone who stopped playing, as they were in their last club. */
  retired: Player[]
}

/** Takes who retired out of the squads and brings newcomers to the clubs of the computer. */
function renewSquads(
  { clubs, saveId, playerClubId }: SeasonRolloverSnapshot,
  players: Player[],
  retiring: Set<string>,
  year: number,
  date: string,
): RenewedSquads {
  const retired = players.filter((player) => retiring.has(player.id))
  const gone = new Set(retiring)
  const newcomers: Player[] = []
  const renewedClubs = clubs.map((club) => {
    const ownRetired = retired.filter((player) => player.clubId === club.id)
    const joined: string[] = []
    if (club.id !== playerClubId) {
      const squad = players.filter((player) => player.clubId === club.id && !gone.has(player.id))
      const renewal = renewSquad(club, squad, ownRetired, saveId, year)
      renewal.leavers.forEach((player) => gone.add(player.id))
      newcomers.push(...renewal.newcomers)
      joined.push(...renewal.newcomers.map((player) => player.id))
    }
    return {
      ...club,
      playerIds: [...club.playerIds.filter((id) => !gone.has(id)), ...joined],
    }
  })
  return {
    rolledPlayers: [
      ...players.map((player) => {
        if (retiring.has(player.id)) return retirePlayer(player)
        return gone.has(player.id) ? { ...player, clubId: null, freeSince: date } : player
      }),
      ...newcomers,
    ],
    clubs: renewedClubs,
    retired,
  }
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

  const seasonSnapshot = {
    ...buildSeasonSnapshot(
      snapshot.activeCompetition,
      compMatches,
      snapshot.players,
      snapshot.currentDate,
    ),
    managedClubId: snapshot.playerClubId,
  }

  const nextYear = seasonSnapshot.year + 1
  const nextStartDate = new Date(Date.UTC(nextYear, 0, 5)).toISOString()

  const activePlayers = snapshot.players.filter((player) => !player.retired)
  const retiring = pickRetirements(activePlayers, snapshot.saveId, nextYear)
  const agedPlayers = rolloverPlayersForNewSeason(
    activePlayers,
    compMatches,
    snapshot.activeCompetition.seasonId,
    nextStartDate,
  )
  const renewal = renewSquads(snapshot, agedPlayers, retiring, nextYear, nextStartDate)
  const { rolledPlayers } = renewal
  const goneIds = new Set(rolledPlayers.flatMap(({ id, retired }) => (retired ? [id] : [])))

  const clubsById = new Map(renewal.clubs.map((c) => [c.id, c]))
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
      const baseClub = clubsById.get(clubId)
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
    }

    for (const league of leagues) {
      const leagueChampionId = standingsByLeague.get(league.id)?.[0]?.clubId
      if (leagueChampionId) awardTrophy(leagueChampionId, league.id, league.name)
    }
    for (const cup of competitions) {
      if (cup.type === 'cup' && cup.championId) awardTrophy(cup.championId, cup.id, cup.name)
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

  const prizes = leagues.flatMap((league) =>
    leaguePrizes(league, standingsByLeague.get(league.id) ?? []),
  )
  for (const club of payPrizes([...clubsById.values()], prizes, nextStartDate)) {
    clubsById.set(club.id, club)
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

  // Next edition of each cup, in the format that the save keeps
  const cups = competitions.filter((c) => c.type === 'cup')
  for (const cup of inDrawOrder(cups, nextCupFormat)) {
    const format = nextCupFormat(cup) ?? {
      phases: [],
      foreignPlayerLimit: cup.rules.foreignPlayerLimit,
      ...(cup.rules.discipline ? { discipline: cup.rules.discipline } : {}),
    }
    const nextCup = createCupEdition({
      id: seasonCompetitionId(cup.id, nextYear),
      name: cup.name,
      country: cup.country ?? '',
      format,
      seasonId: String(nextYear),
      startDate: cupStartDate(nextStartDate, format),
      seed: hashSeed(`${snapshot.saveId}:${cup.id}:${nextYear}`),
      clubs: [...clubsById.values()],
      isEligible: (club) =>
        !cup.country || club.countryCode === cup.country || cup.clubIds.includes(club.id),
      leagueTable: (leagueId) => {
        const league = leagues.find(({ id }) => baseCompetitionId(id) === leagueId)
        return (standingsByLeague.get(league?.id ?? '') ?? []).map(({ clubId }) => clubId)
      },
      leagueClubIds: (leagueId) =>
        nextCompetitions.find((c) => c.type === 'league' && baseCompetitionId(c.id) === leagueId)
          ?.clubIds ?? [],
      cupChampion: (cupId) => cups.find(({ id }) => baseCompetitionId(id) === cupId)?.championId,
      cupClubIds: (cupId) =>
        nextCompetitions.find(({ id }) => baseCompetitionId(id) === cupId)?.clubIds ?? [],
      isFirstSeason: false,
    })
    if (nextCup) {
      nextCompetitions.push(nextCup.competition)
      nextMatches.push(...nextCup.matches)
    }
  }

  // The managed club's academy: a year older, plus the new intake
  const playerClub = clubsById.get(snapshot.playerClubId)
  const academy = playerClub
    ? ageAcademy(snapshot.youthPlayers, playerClub, snapshot.saveId, nextYear)
    : { staying: snapshot.youthPlayers, leaving: [] }
  const slots = Math.max(0, MAX_YOUTH_PLAYERS - academy.staying.length)
  const newYouth = generateYouthIntake(
    snapshot.playerClubId,
    playerClub?.youthAcademy.level ?? 1,
    hashSeed(`${snapshot.saveId}:${snapshot.playerClubId}:youth:${nextYear}`),
    playerClub?.countryCode,
  ).slice(0, slots)

  const names = (players: Player[]) => players.map((player) => player.name).join(', ')
  const farewell = (key: 'retirements' | 'youthLeft', own: Player[], others: Player[] = []) => {
    if (own.length === 0) return
    seasonInbox.push({
      id: `inbox_${key}_${nextYear}`,
      clubId: snapshot.playerClubId,
      date: nextStartDate,
      category: key === 'youthLeft' ? 'youth' : 'locker_room',
      text: {
        title: localized(`news.${key}.title`),
        subtitle: localized(`news.${key}.subtitle`, { players: names(own) }),
        ...(others.length > 0
          ? { body: localized(`news.${key}.body`, { players: names(own), others: names(others) }) }
          : {}),
      },
      read: false,
      actionRoute: key === 'youthLeft' ? '/game/youth' : '/game/squad',
    })
  }
  const isOwn = (player: Player) => player.clubId === snapshot.playerClubId
  farewell(
    'retirements',
    renewal.retired.filter(isOwn),
    mostNotable(
      renewal.retired.filter((player) => !isOwn(player)),
      5,
    ),
  )
  farewell('youthLeft', academy.leaving)

  return {
    nextYear,
    nextStartDate,
    seasonSnapshot,
    rolledPlayers,
    updatedClubs: [...clubsById.values()],
    nextCompetitions,
    nextMatches,
    youthPlayers: [...academy.staying, ...newYouth],
    leavingYouthIds: academy.leaving.map((player) => player.id),
    retiredIds: snapshot.players.flatMap(({ id }) => (goneIds.has(id) ? [id] : [])),
    seasonInbox,
  }
}
