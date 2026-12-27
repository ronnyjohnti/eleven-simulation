import type { Club, Player } from '@eleven/shared-types'
import {
  ALL_SEED_PLAYERS,
  BRAZIL_SERIE_A_CLUBS,
  BRAZIL_SERIE_B_CLUBS,
  DATABASES,
  FOREIGN_CLUBS,
  withRealTransferBudget,
  type ClubSeed,
  type DatabaseDefinition,
  type DatabaseLeagueDefinition,
} from '@eleven/database-schema'
import { calculatePlayerOverall } from '@/utils/playerPositions'
import { BUNDLED_DATABASE_ID, fetchBundledDatabase, findDatabase } from './bundled-database'
import { buildClubEntity } from './club-entity'
import { listCustomDatabaseDefinitions } from './custom-databases'

const STARTERS = 11

export interface CareerDatabase {
  definition: DatabaseDefinition
  /** Comes with the game, as opposed to what somebody imported. */
  isBuiltIn: boolean
}

export interface CareerClub {
  club: ClubSeed
  league: DatabaseLeagueDefinition
}

export interface CareerDatabaseContent {
  leagues: DatabaseLeagueDefinition[]
  clubs: CareerClub[]
  players: Player[]
}

export interface CareerClubSummary {
  club: Club
  squadSize: number
  /** Mean rating of the best eleven players; null when the base has no players for the club. */
  startersRating: number | null
}

/** Bases a career can start from, the default one first. */
export async function listCareerDatabases(): Promise<CareerDatabase[]> {
  const imported = listCustomDatabaseDefinitions().map((definition) => ({
    definition,
    isBuiltIn: false,
  }))
  const builtIn = DATABASES.map((definition) => ({ definition, isBuiltIn: true }))
  const replaced = imported.find(({ definition }) => definition.id === BUNDLED_DATABASE_ID)
  const others = imported.filter((database) => database !== replaced)
  if (replaced) return [replaced, ...builtIn, ...others]
  try {
    const { database } = await fetchBundledDatabase()
    if (database) return [{ definition: database, isBuiltIn: true }, ...builtIn, ...others]
  } catch {
    // Offline: the generated bases remain available
  }
  return [...builtIn, ...others]
}

export async function loadCareerDatabase(
  definition: DatabaseDefinition,
): Promise<CareerDatabaseContent> {
  const isGenerated = DATABASES.some(({ id }) => id === definition.id)
  const content = isGenerated
    ? {
        clubs: [...BRAZIL_SERIE_A_CLUBS, ...BRAZIL_SERIE_B_CLUBS, ...FOREIGN_CLUBS],
        players: ALL_SEED_PLAYERS,
      }
    : await findDatabase(definition.id)
  const clubsById = new Map(
    ((content?.clubs ?? []) as unknown as ClubSeed[]).map((club) => [club.id, club]),
  )
  const clubs = definition.leagues.flatMap((league) =>
    league.clubIds.flatMap((id) => {
      const club = clubsById.get(id)
      return club ? [{ club, league }] : []
    }),
  )
  return { leagues: definition.leagues, clubs, players: content?.players ?? [] }
}

/** The club as the career will create it. */
export function summarizeClub({ club, league }: CareerClub, players: Player[]): CareerClubSummary {
  const squad = players.filter(({ clubId }) => clubId === club.id)
  const entity = buildClubEntity(club, league.id, league.country, squad)
  const best = squad
    .map(calculatePlayerOverall)
    .sort((a, b) => b - a)
    .slice(0, STARTERS)
  return {
    // What the base says about the club wins over what the game would make up
    club: withRealTransferBudget({ ...entity, ...(club as Partial<Club>) } as Club),
    squadSize: squad.length,
    startersRating:
      best.length > 0 ? Math.round(best.reduce((sum, value) => sum + value, 0) / best.length) : null,
  }
}
