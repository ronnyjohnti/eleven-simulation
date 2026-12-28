import type { Table } from 'dexie'
import type { Club, Competition, CupDefinition, CupFormat, Match, Player } from '@eleven/shared-types'
import {
  COPA_DO_BRASIL,
  generateCupClubPlayers,
  getMissingCupClubs,
  withClubState,
} from '@eleven/database-schema'
import {
  addMissingSecondLegs,
  baseCompetitionId,
  clubsOutsideLeagues,
  countFreeClubs,
  createCupEdition,
  cupStartDate,
  isOfStates,
  currentSeasonCompetitions,
  withIndividualPotential,
  withMarketValue,
} from '@eleven/simulation-engine'
import { buildClubEntity } from './club-entity'

type LeagueClub = Club & { competitionId?: string }
type LeagueInfo = Pick<Competition, 'id' | 'clubIds'> & { country?: string }

interface CupTables {
  clubs: Table<Club, string>
  players: Table<Player, string>
  competitions: Table<Competition, string>
  matches: Table<Match, string>
}

const clubIdsOf = (leagues: LeagueInfo[], leagueId: string) =>
  leagues.find(({ id }) => baseCompetitionId(id) === leagueId)?.clubIds ?? []

/**
 * Clubs that may enter a cup by reputation: the ones of its country, by their own data or by their
 * league. A cup without a country takes them from anywhere.
 */
function clubsOfCountry<T extends LeagueClub>(country: string, clubs: T[], leagues: LeagueInfo[]) {
  if (!country) return clubs
  const inLeagues = new Set(
    leagues.filter((league) => league.country === country).flatMap(({ clubIds }) => clubIds),
  )
  return clubs.filter((club) => club.countryCode === country || inLeagues.has(club.id))
}

const clubsOfRegion = <T extends LeagueClub>(
  { country, states }: CupDefinition,
  clubs: T[],
  leagues: LeagueInfo[],
) => clubsOfCountry(country, clubs, leagues).filter((club) => isOfStates(club, states))

/** The guest clubs a world lacks to play the cup, with squads for the ones without players. */
export function missingCupWorld(
  cup: CupDefinition,
  world: { clubs: LeagueClub[]; players: Player[]; leagues: LeagueInfo[] },
  year: number,
): { clubs: Array<Club & { competitionId: string }>; players: Player[] } {
  const free = countFreeClubs(
    cup.phases,
    clubsOfRegion(cup, world.clubs, world.leagues).map(({ id }) => id),
    (leagueId) => clubIdsOf(world.leagues, leagueId),
  )
  const seeds = getMissingCupClubs(
    cup,
    world.clubs.map(({ id }) => id),
    clubsOutsideLeagues(cup.phases) - free,
  )
  const withSquad = new Set(world.players.map(({ clubId }) => clubId))
  const players = generateCupClubPlayers(
    seeds.filter(({ id }) => !withSquad.has(id)),
    year,
    `pc-${cup.id}`,
  )
  const everyone = [...world.players.filter(({ clubId }) => clubId !== null), ...players]
  return {
    clubs: seeds.map((seed) => ({
      ...buildClubEntity(seed, cup.id, seed.countryCode, everyone),
      stadium: { name: `${seed.name} Arena`, capacity: 2_000 + seed.reputation * 150 },
    })),
    players: players.map((player) => withMarketValue(withIndividualPotential(player))),
  }
}

/** First edition of a cup in a new career. */
export function createFirstCup(
  cup: CupDefinition,
  world: { clubs: LeagueClub[]; leagues: LeagueInfo[] },
  season: { id: string; startDate: string; seed: number },
  /** Cups of the season already drawn, whose clubs this one may leave out. */
  drawn: Competition[] = [],
) {
  const format = cupFormat(cup)
  const eligible = new Set(
    clubsOfRegion(cup, world.clubs, world.leagues).map(({ id }) => id),
  )
  return createCupEdition({
    id: cup.id,
    name: cup.name,
    country: cup.country,
    format,
    seasonId: season.id,
    startDate: cupStartDate(season.startDate, format),
    seed: season.seed,
    clubs: world.clubs,
    isEligible: ({ id }) => eligible.has(id),
    leagueClubIds: (leagueId) => clubIdsOf(world.leagues, leagueId),
    cupClubIds: (cupId) => drawn.find(({ id }) => id === cupId)?.clubIds ?? [],
    isFirstSeason: true,
  })
}

const cupFormat = ({
  phases,
  discipline,
  foreignPlayerLimit,
  prizes,
  daysAfterLeague,
  notInCups,
  season,
  championPhase,
  currency,
  exchangeRate,
  states,
  titleType,
  deals,
}: CupDefinition): CupFormat => ({
  phases,
  ...(prizes ? { prizes } : {}),
  ...(daysAfterLeague ? { daysAfterLeague } : {}),
  ...(notInCups ? { notInCups } : {}),
  ...(season ? { season } : {}),
  ...(championPhase ? { championPhase } : {}),
  ...(currency ? { currency } : {}),
  ...(exchangeRate ? { exchangeRate } : {}),
  ...(discipline ? { discipline } : {}),
  ...(states?.length ? { states } : {}),
  ...(titleType ? { titleType } : {}),
  ...(deals?.length ? { deals } : {}),
  foreignPlayerLimit: foreignPlayerLimit ?? null,
})

/**
 * Brings a career from before cups had a format in the save up to date: it receives the one of the
 * Copa do Brasil for the next edition, with the clubs that are missing for it, and a phase not
 * started yet gets its second legs.
 */
export async function updateCupWorld(db: CupTables): Promise<void> {
  const competitions = currentSeasonCompetitions(await db.competitions.toArray())
  const cup = competitions.find((item) => baseCompetitionId(item.id) === COPA_DO_BRASIL.id)
  if (!cup || cup.rules.cupPhases || cup.rules.nextCupFormat) return

  const legs = addMissingSecondLegs(
    cup,
    await db.matches.where('competitionId').equals(cup.id).toArray(),
  )
  await db.competitions.put({
    ...(legs?.cup ?? cup),
    rules: { ...cup.rules, nextCupFormat: cupFormat(COPA_DO_BRASIL) },
  })
  if (legs) await db.matches.bulkPut(legs.matches)

  const leagues = competitions.filter(({ type }) => type === 'league')
  const clubs = await db.clubs.toArray()
  const world = missingCupWorld(
    COPA_DO_BRASIL,
    { clubs, players: await db.players.toArray(), leagues },
    Number(cup.seasonId),
  )
  await db.clubs.bulkPut([...clubs, ...world.clubs].map(withClubState))
  await db.players.bulkAdd(world.players)
}
