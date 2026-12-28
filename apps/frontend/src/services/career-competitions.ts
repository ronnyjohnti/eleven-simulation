import type {
  Club,
  Competition,
  CompetitionSeason,
  ExchangeRates,
  Match,
  Player,
  Venue,
} from '@eleven/shared-types'
import {
  getDatabaseCups,
  withClubState,
  type DatabaseDefinition,
  type DatabaseLeagueDefinition,
} from '@eleven/database-schema'
import {
  FALLBACK_RATES,
  alignToCareerWeek,
  createNextSeasonCompetition,
  economyContext,
  editionYear,
  firstMatchDate,
  getDisciplineRules,
  hashSeed,
  homeMatchesPerWeek,
  inDrawOrder,
  playPast,
  seasonStart,
  startEconomy,
  withOwnVenues,
  withVenues,
  withExchangeRate,
} from '@eleven/simulation-engine'
import { withTitleType } from '@/utils/titles'
import { withCompanyNames } from './career-companies'
import { createFirstCup, missingCupWorld } from './cup-world'

/** Per match, in the competitions of the CBF. Other countries have no such rule by default. */
const BRAZIL_FOREIGN_PLAYER_LIMIT = 9

type LeagueClub = Club & { competitionId: string }

export interface CareerWorld {
  /** First day of the season of the chosen league. */
  startDate: string
  competitions: Competition[]
  matches: Match[]
  clubs: LeagueClub[]
  players: Player[]
  venues: Venue[]
}

export interface CareerWorldInput {
  definition: DatabaseDefinition
  clubs: LeagueClub[]
  players: Player[]
  saveId: string
  playerClubId: string
  leagueId: string
  /** The day the data of the base was taken, from which the first season is counted. */
  baseDate: string
  /** Rates of the day the career is created, for the money of each competition. */
  exchange?: ExchangeRates
}

// What the database leaves out, or empty in the editor, follows the default of the game
const places = (value: unknown, fallback: number) => (typeof value === 'number' ? value : fallback)

function describeLeague(league: DatabaseLeagueDefinition, exchange: ExchangeRates): Competition {
  const isSerieA = league.id === 'br-serie-a'
  const isSerieB = league.id === 'br-serie-b'
  return {
    id: league.id,
    name: league.name,
    type: 'league',
    gender: 'male',
    country: league.country,
    ...(league.tier !== undefined ? { tier: league.tier } : {}),
    seasonId: '',
    clubIds: league.clubIds,
    rounds: [],
    rules: withExchangeRate(
      {
        teamCount: league.clubIds.length,
        foreignPlayerLimit:
          typeof league.foreignPlayerLimit === 'number'
            ? league.foreignPlayerLimit
            : league.country === 'BRA'
              ? BRAZIL_FOREIGN_PLAYER_LIMIT
              : null,
        transferWindows: league.transferWindows ?? [],
        promotionSpots: places(league.promotionSpots, isSerieB ? 4 : 0),
        relegationSpots: places(league.relegationSpots, isSerieA || isSerieB ? 4 : 2),
        ...(league.continentalSpots !== undefined
          ? { continentalSpots: league.continentalSpots }
          : {}),
        pointsForWin: 3,
        ...(league.turns ? { turns: league.turns } : {}),
        ...(league.prizes ? { prizes: league.prizes } : {}),
        ...(league.season ? { season: league.season } : {}),
        ...(league.currency ? { currency: league.currency } : {}),
        ...(league.broadcast ? { broadcast: league.broadcast } : {}),
        ...(league.titleType ? { titleType: league.titleType } : {}),
        ...(league.deals?.length ? { deals: league.deals } : {}),
        discipline: getDisciplineRules(league.id),
      },
      league.country,
      exchange,
    ),
  }
}

/** A career begins with the season of the club, so other countries may be in the middle of theirs. */
function careerStart(season: CompetitionSeason | undefined, baseDate: string): string {
  if (!season) return baseDate
  const start = seasonStart(season, editionYear(season, baseDate))
  return alignToCareerWeek(start, baseDate).toISOString()
}

export function createCareerWorld(input: CareerWorldInput): CareerWorld {
  const { saveId, playerClubId, exchange = FALLBACK_RATES } = input
  const named = withCompanyNames(input.definition, input.clubs)
  const { definition } = named
  const ownLeague = definition.leagues.find(({ id }) => id === input.leagueId)
  const startDate = careerStart(ownLeague?.season, input.baseDate)
  /** The edition in progress on the first day. Without its own season, it begins with the career. */
  const editionOf = (season: CompetitionSeason | undefined) => {
    const year = season ? editionYear(season, startDate) : new Date(startDate).getUTCFullYear()
    const start = season ? firstMatchDate(season, year, startDate) : new Date(startDate)
    return { year, start }
  }

  const competitions: Competition[] = []
  const matches: Match[] = []
  for (const league of definition.leagues) {
    const { year, start } = editionOf(league.season)
    const edition = createNextSeasonCompetition(describeLeague(league, exchange), year, start)
    // The first edition of a career has the plain id of the competition
    const rename = (id: string) => id.replace(edition.competition.id, league.id)
    competitions.push({
      ...edition.competition,
      id: league.id,
      rounds: edition.competition.rounds.map((round) => ({
        ...round,
        matchIds: round.matchIds.map(rename),
      })),
    })
    matches.push(
      ...edition.matches.map((match) => ({
        ...match,
        id: rename(match.id),
        competitionId: league.id,
        seed: hashSeed(`${saveId}:${match.id}`),
      })),
    )
  }

  // The cups of the database, with the clubs that play in no league of the game
  let clubs = named.clubs.map(withClubState)
  let players = input.players
  const cups = getDatabaseCups(definition).map((cup) =>
    withExchangeRate(cup, cup.country, exchange),
  )
  for (const cup of cups) {
    const world = { clubs, players, leagues: definition.leagues }
    const guests = missingCupWorld(cup, world, editionOf(cup.season).year)
    clubs = [...clubs, ...guests.clubs]
    players = [...players, ...guests.players]
  }
  const settled = withOwnVenues(clubs, definition.stadiums)
  clubs = withVenues(settled.clubs, settled.venues)
  for (const cup of inDrawOrder(cups, (item) => item)) {
    const { year, start } = editionOf(cup.season)
    const edition = createFirstCup(
      cup,
      { clubs, leagues: definition.leagues },
      { id: String(year), startDate: start.toISOString(), seed: hashSeed(`${saveId}:${cup.id}`) },
      competitions,
    )
    if (!edition) continue
    competitions.push(edition.competition)
    matches.push(...edition.matches)
  }

  const withTitle = withTitleType(clubs)
  const played = playPast(
    { competitions: competitions.map(withTitle), matches, clubs, players },
    { saveId, playerClubId, date: startDate },
  )
  // The past was played without money; the books open on the first day
  const context = economyContext(
    {
      saveId,
      managedClubId: playerClubId,
      date: startDate,
      ...(definition.companies ? { companies: definition.companies } : {}),
    },
    played.competitions,
    played.clubs,
  )
  const squads = new Map<string, Player[]>()
  for (const player of played.players) {
    if (!player.clubId) continue
    const squad = squads.get(player.clubId)
    if (squad) squad.push(player)
    else squads.set(player.clubId, [player])
  }
  const opened = played.clubs.map((club) =>
    startEconomy(
      club,
      squads.get(club.id) ?? [],
      homeMatchesPerWeek(club.id, played.matches, startDate),
      context,
    ),
  )
  return { ...played, clubs: opened as LeagueClub[], venues: settled.venues, startDate }
}
