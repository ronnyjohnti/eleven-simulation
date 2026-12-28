export { SCHEMA_VERSION, SCHEMA_V1, SCHEMA_V2, SCHEMA_V3, SCHEMA_V4, SCHEMA_V5, SCHEMA_V6 } from './schema'
export { dropInventedLimit, createDatabase, bindSchema } from './migrations'
export * from './import-schema'
export * from './zod-schemas'
export { BRAZIL_SERIE_A_CLUBS } from './seeds/brazil-serie-a'
export type { ClubSeed } from './seeds/brazil-serie-a'
export { BRAZIL_SERIE_B_CLUBS } from './seeds/brazil-serie-b'
export { COPA_DO_BRASIL, withClubState } from './seeds/brazil-cup-clubs'
export {
  generateCupClubPlayers,
  getDatabaseCups,
  getMissingCupClubs,
  type CupClubSeed,
} from './seeds/cup-guests'
export { FOREIGN_CLUBS, FOREIGN_LEAGUES_META } from './seeds/foreign-leagues'
export type { ForeignClubSeed } from './seeds/foreign-leagues'
export {
  BRAZIL_SERIE_A_PLAYERS,
  BRAZIL_SERIE_B_PLAYERS,
  FOREIGN_CLUB_PLAYERS,
  ALL_SEED_PLAYERS,
  generatePlayersForClubs,
} from './seeds/players-generator'
export { getRealTransferBudget, withRealTransferBudget } from './seeds/transfer-budgets'
export { leagueBroadcast, startingDebts, ticketPrice } from './seeds/finances'
export { DATABASES } from './seeds/databases'
export type { DatabaseDefinition, DatabaseLeagueDefinition } from './seeds/databases'
