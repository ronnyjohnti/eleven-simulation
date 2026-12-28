import type {
  Club,
  Competition,
  InboxMessage,
  ManagerStatus,
  Match,
  Player,
  PlayerAward,
  Save,
  SeasonSnapshot,
  Standing,
} from '@eleven/shared-types'
import {
  buildSeasonSnapshot,
  createNextSeasonCompetition,
  rolloverPlayersForNewSeason,
} from './rollover'
import {
  alignToCareerWeek,
  competitionsToRenew,
  editionsOf,
  firstMatchDate,
  isEditionOver,
  matchesByCompetition,
  nextEditionYear,
  seasonLabel,
  seasonOf,
} from '../competition/seasonDates'
import { competitionAwards, withAwards } from './playerRecords'
import { rankCampaigns } from '../competition/cupRanking'
import { withTrophy } from '../competition/trophies'
import { applyPromotionRelegation } from '../competition/season'
import {
  baseCompetitionId,
  currentSeasonCompetitions,
  seasonCompetitionId,
} from '../competition/currentSeason'
import { calculateStandings } from '../competition/standings'
import { broadcastPrizes } from '../finance/broadcast'
import { resetEconomy, withOwnerSupport } from '../finance/economy'
import { dealPayments, leaguePrizes, payPrizes } from '../finance/prizes'
import {
  createCupEdition,
  cupStartDate,
  inDrawOrder,
  isOfStates,
  nextCupFormat,
} from '../competition/cupEdition'
import { ageAcademy, mostNotable, pickRetirements, renewSquad, retirePlayer } from './squadRenewal'
import { generateYouthIntake } from '../youth/academy'
import { hashSeed } from '../transfer/dates'
import { MAX_YOUTH_PLAYERS } from '../constants'
import { reviewManagerSeason, type ManagerUpdate } from './board'
import { leagueReputationChanges, withReputationChange } from './reputation'
import { localized } from '../utils/localized'

export interface SeasonRolloverSnapshot {
  saveId: string
  playerClubId: string
  currentDate: string // ISO date
  careerMode?: Save['careerMode']
  manager?: ManagerStatus
  competitions: Competition[]
  clubs: Club[]
  players: Player[]
  matches: Match[]
  youthPlayers: Player[]
}

export interface SeasonRolloverPatch {
  /** Season that the manager's league finished, when it was one of the renewed competitions. */
  seasonSnapshot?: SeasonSnapshot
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
  /** How the season changed the position of the manager; absent when his league did not end. */
  manager?: ManagerStatus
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
  /** Clubs whose season is the one that begins. */
  isRenewed: (club: Club) => boolean,
  year: number,
  date: string,
): RenewedSquads {
  const retired = players.filter((player) => retiring.has(player.id))
  const gone = new Set(retiring)
  const newcomers: Player[] = []
  const renewedClubs = clubs.map((club) => {
    if (!isRenewed(club)) return club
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

/** What a title of a cup adds to the name of the club. */
const CUP_REPUTATION = 0.5
const CONTINENTAL_REPUTATION = 1.5

/** Players whose club turns the season twice in a few months, after a transfer, only age once. */
const MIN_DAYS_BETWEEN_BIRTHDAYS = 200

/**
 * Pure season rollover planner (Functional Core).
 * Renews every competition whose next season has come: promotion/relegation, prizes, cup draws and
 * fixtures, and the squads of the clubs of the leagues that turned. Returns null when it is not
 * time for any of them.
 */
export function planSeasonRollover(snapshot: SeasonRolloverSnapshot): SeasonRolloverPatch | null {
  const date = snapshot.currentDate
  const current = currentSeasonCompetitions(snapshot.competitions)
  const matchesById = matchesByCompetition(snapshot.matches)
  const matchesOf = ({ id }: Competition) => matchesById.get(id) ?? []
  const competitions = competitionsToRenew(current, matchesById, date)
  if (competitions.length === 0) return null

  const leagues = competitions.filter((c) => c.type === 'league')
  const activeCompetition = leagues.find((c) => c.clubIds.includes(snapshot.playerClubId))
  const seasonSnapshot = activeCompetition && {
    ...buildSeasonSnapshot(
      activeCompetition,
      matchesOf(activeCompetition),
      snapshot.players,
      date,
    ),
    label: seasonLabel(activeCompetition),
    managedClubId: snapshot.playerClubId,
  }
  const newsYear = new Date(date).getUTCFullYear()

  // Each club turns the season with its league; the ones without a league, with their cup
  const inLeague = new Map(
    current.flatMap((c) => (c.type === 'league' ? c.clubIds.map((id) => [id, c.id] as const) : [])),
  )
  const renewedIds = new Set(competitions.map(({ id }) => id))
  const renewedBaseIds = new Set(competitions.map(({ id }) => baseCompetitionId(id)))
  const renewedClubIds = new Set(
    snapshot.clubs
      .filter(({ id, competitionId }) =>
        inLeague.has(id)
          ? renewedIds.has(inLeague.get(id)!)
          : renewedBaseIds.has(baseCompetitionId(competitionId ?? '')),
      )
      .map(({ id }) => id),
  )
  const agesNow = (player: Player) =>
    !player.retired &&
    (player.clubId ? renewedClubIds.has(player.clubId) : Boolean(activeCompetition)) &&
    (!player.agedAt ||
      Date.parse(date) - Date.parse(player.agedAt) > MIN_DAYS_BETWEEN_BIRTHDAYS * 86_400_000)
  const seasonPlayers = snapshot.players.filter(agesNow)
  const others = snapshot.players.filter((player) => !player.retired && !agesNow(player))
  const retiring = pickRetirements(seasonPlayers, snapshot.saveId, newsYear)
  const awards = new Map<string, PlayerAward[]>()
  for (const competition of competitions) {
    for (const [id, won] of competitionAwards(competition, snapshot.players)) {
      awards.set(id, [...(awards.get(id) ?? []), ...won])
    }
  }
  const agedPlayers = rolloverPlayersForNewSeason(
    seasonPlayers,
    date,
    [...renewedIds],
  )
  const renewal = renewSquads(
    snapshot,
    [...agedPlayers, ...others].map((player) => withAwards(player, awards.get(player.id))),
    retiring,
    ({ id }) => renewedClubIds.has(id),
    newsYear,
    date,
  )
  const { rolledPlayers } = renewal
  const goneIds = new Set(rolledPlayers.flatMap(({ id, retired }) => (retired ? [id] : [])))

  const clubsById = new Map(renewal.clubs.map((c) => [c.id, c]))
  const clubIdsOverride = new Map<string, string[]>()
  const seasonInbox: InboxMessage[] = []

  // Promotion & relegation between consecutive tiers of the same country
  const tableOf = (league: Competition) =>
    calculateStandings(matchesOf(league), league.clubIds, league.rules.pointsForWin)
  const standingsByLeague = new Map(leagues.map((league) => [league.id, tableOf(league)]))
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
      const adapted = clubId === snapshot.playerClubId ? club : resetEconomy(club)
      const movedClub: Club = { ...adapted, competitionId: baseCompetitionId(league.id) }
      clubsById.set(clubId, movedClub)
    }
  }

  const topLeague = activeCompetition
    ? leagues
        .filter((l) => l.country === activeCompetition.country)
        .sort((x, y) => leagueTier(x) - leagueTier(y))[0]
    : undefined

  if (topLeague && seasonSnapshot) {
    const season = seasonLabel(topLeague)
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
      id: `inbox_season_${topLeague.id}`,
      clubId: snapshot.playerClubId,
      date,
      category: 'competition',
      text: {
        title: localized('news.seasonEnd.title', {
          season,
          club: champName,
          league: topLeague.name,
        }),
        subtitle: topMove
          ? localized('news.seasonEnd.subtitle', {
              promoted: promotedNames,
              relegated: relegatedNames,
            })
          : localized('news.seasonOver', { season }),
      },
      read: false,
      actionRoute: '/game/standings',
    })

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
      id: `inbox_awards_${topLeague.id}`,
      clubId: snapshot.playerClubId,
      date,
      category: 'competition',
      text: {
        title: localized('news.awards.title', { season }),
        subtitle: localized('news.awards.subtitle', {
          mvp: mvpPlayer?.name ?? '—',
          scorer: topScorerPlayer?.name ?? '—',
        }),
        body: localized('news.awards.body', {
          season,
          mvp: nameWithClub(mvpPlayer),
          scorer: nameWithClub(topScorerPlayer),
          assister: nameWithClub(topAssisterPlayer),
        }),
      },
      read: false,
      actionRoute: '/game/history',
    })
  }

  for (const league of leagues) {
    const champion = clubsById.get(standingsByLeague.get(league.id)?.[0]?.clubId ?? '')
    if (champion) clubsById.set(champion.id, withTrophy(champion, league))
  }

  const prizes = leagues.flatMap((league) => {
    const table = standingsByLeague.get(league.id) ?? []
    return [
      ...leaguePrizes(league, table),
      ...dealPayments(league),
      ...broadcastPrizes(league, table, clubsById, date),
    ]
  })
  for (const club of payPrizes([...clubsById.values()], prizes, date)) {
    clubsById.set(club.id, club)
  }

  // The board judges the season by the size that the club had in it
  let review: ManagerUpdate | undefined
  if (activeCompetition) {
    const table = standingsByLeague.get(activeCompetition.id) ?? []
    const isIn = (ids: string[]) => ids.includes(snapshot.playerClubId)
    review = reviewManagerSeason(
      {
        saveId: snapshot.saveId,
        date,
        careerMode: snapshot.careerMode ?? 'manager',
        managedClubId: snapshot.playerClubId,
        clubs: [...clubsById.values()],
        competitions: current,
        status: snapshot.manager ?? {},
      },
      {
        position: table.findIndex(({ clubId }) => clubId === snapshot.playerClubId) + 1,
        total: table.length,
        isPromoted: moves.some(({ promotedIds }) => isIn(promotedIds)),
        isRelegated: moves.some(({ relegatedIds }) => isIn(relegatedIds)),
      },
    )
    seasonInbox.push(...review.messages)
  }

  const promotedIds = moves.flatMap((move) => move.promotedIds)
  const relegatedIds = moves.flatMap((move) => move.relegatedIds)
  const reputationChanges = leagues.map((league) =>
    leagueReputationChanges(
      standingsByLeague.get(league.id) ?? [],
      clubsById,
      promotedIds,
      relegatedIds,
    ),
  )
  const cupWinners = competitions.flatMap(({ type, country, championId }) =>
    type !== 'league' && championId
      ? [new Map([[championId, country ? CUP_REPUTATION : CONTINENTAL_REPUTATION]])]
      : [],
  )
  for (const [clubId, change] of [...reputationChanges, ...cupWinners].flatMap((m) => [...m])) {
    const club = clubsById.get(clubId)
    if (club) clubsById.set(clubId, withReputationChange(club, change))
  }

  const ended = new Set(leagues.flatMap((league) => league.clubIds))
  const inLeagues = new Set(
    current.filter((item) => item.type === 'league').flatMap((league) => league.clubIds),
  )
  for (const club of clubsById.values()) {
    const closesBooks = ended.has(club.id) || !inLeagues.has(club.id)
    if (closesBooks && club.id !== snapshot.playerClubId) {
      clubsById.set(club.id, withOwnerSupport(club, date))
    }
  }

  // Generate next season league competitions and fixtures
  const nextCompetitions: Competition[] = []
  const nextMatches: Match[] = []
  const startOf = (competition: Competition) => {
    const planned = firstMatchDate(seasonOf(competition), nextEditionYear(competition), date)
    return planned < new Date(date) ? alignToCareerWeek(new Date(date), date) : planned
  }
  for (const lg of leagues) {
    const { competition: nextComp, matches: lgMatches } = createNextSeasonCompetition(
      { ...lg, clubIds: clubIdsOverride.get(lg.id) ?? lg.clubIds },
      nextEditionYear(lg),
      startOf(lg),
    )
    nextCompetitions.push(nextComp)
    nextMatches.push(...lgMatches)
  }

  // Next edition of each cup, in the format that the save keeps. The others may be in the middle
  // of theirs, so places come from the latest one that ended and clubs from the one in progress.
  const inProgress = (id: string) =>
    nextCompetitions.find((c) => baseCompetitionId(c.id) === id) ??
    current.find((c) => baseCompetitionId(c.id) === id)
  const finalTable = (leagueId: string) => {
    const league = editionsOf(snapshot.competitions, leagueId).find(
      (c) => matchesOf(c).length > 0 && isEditionOver(c, matchesOf(c)),
    )
    return league ? (standingsByLeague.get(league.id) ?? tableOf(league)) : []
  }
  const cups = competitions.filter((c) => c.type === 'cup')
  for (const cup of inDrawOrder(cups, nextCupFormat)) {
    const format = nextCupFormat(cup) ?? {
      phases: [],
      foreignPlayerLimit: cup.rules.foreignPlayerLimit,
      ...(cup.rules.discipline ? { discipline: cup.rules.discipline } : {}),
    }
    const year = nextEditionYear(cup)
    const nextCup = createCupEdition({
      id: seasonCompetitionId(cup.id, year),
      name: cup.name,
      country: cup.country ?? '',
      format,
      seasonId: String(year),
      startDate: cupStartDate(startOf(cup), format),
      seed: hashSeed(`${snapshot.saveId}:${cup.id}:${year}`),
      clubs: [...clubsById.values()],
      isEligible: (club) =>
        cup.clubIds.includes(club.id) ||
        ((!cup.country || club.countryCode === cup.country) && isOfStates(club, format.states)),
      leagueTable: (leagueId) => finalTable(leagueId).map(({ clubId }) => clubId),
      leagueClubIds: (leagueId) => inProgress(leagueId)?.clubIds ?? [],
      cupChampion: (cupId, place) => {
        const last = editionsOf(snapshot.competitions, cupId).find((c) => c.championId)
        return place === 'runnerUp' ? last?.runnerUpId : last?.championId
      },
      cupRanking: (cupId, editions) => {
        const last = editionsOf(snapshot.competitions, cupId)
          .filter((c) => c.championId)
          .slice(0, editions)
        return rankCampaigns(last, last.flatMap(matchesOf))
      },
      cupClubIds: (cupId) => inProgress(cupId)?.clubIds ?? [],
      isFirstSeason: false,
    })
    if (nextCup) {
      nextCompetitions.push(nextCup.competition)
      nextMatches.push(...nextCup.matches)
    }
  }

  // The managed club's academy: a year older, plus the new intake
  const playerClub = clubsById.get(snapshot.playerClubId)
  const academy =
    playerClub && activeCompetition
      ? ageAcademy(snapshot.youthPlayers, playerClub, snapshot.saveId, newsYear)
      : { staying: snapshot.youthPlayers, leaving: [] }
  const slots = activeCompetition ? Math.max(0, MAX_YOUTH_PLAYERS - academy.staying.length) : 0
  const newYouth = generateYouthIntake(
    snapshot.playerClubId,
    playerClub?.youthAcademy.level ?? 1,
    hashSeed(`${snapshot.saveId}:${snapshot.playerClubId}:youth:${newsYear}`),
    playerClub?.countryCode,
  ).slice(0, slots)

  const names = (players: Player[]) => players.map((player) => player.name).join(', ')
  const farewell = (key: 'retirements' | 'youthLeft', own: Player[], others: Player[] = []) => {
    if (own.length === 0) return
    seasonInbox.push({
      id: `inbox_${key}_${newsYear}`,
      clubId: snapshot.playerClubId,
      date,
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
    ...(seasonSnapshot ? { seasonSnapshot } : {}),
    rolledPlayers,
    updatedClubs: [...clubsById.values()],
    nextCompetitions,
    nextMatches,
    youthPlayers: [...academy.staying, ...newYouth],
    leavingYouthIds: academy.leaving.map((player) => player.id),
    retiredIds: snapshot.players.flatMap(({ id }) => (goneIds.has(id) ? [id] : [])),
    seasonInbox,
    ...(review ? { manager: review.status } : {}),
  }
}
