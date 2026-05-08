/**
 * IndexedDB schema definition.
 * Tables and their indexes for DexieJS.
 *
 * Syntax: primary key first, then secondary indexes separated by commas.
 * Compound indexes use brackets: [field1+field2]
 */

export const SCHEMA_VERSION = 1

/**
 * Table schema for DexieJS version 1.
 * Extended per TASKS.md (T-024, T-025).
 */
export const SCHEMA_V1 = {
  // Core save data
  saves: 'id, updatedAt',

  // Domain entities
  players: 'id, clubId, nationality, age',
  clubs: 'id, gender',
  matches: 'id, competitionId, date, homeClubId, awayClubId',
  competitions: 'id, seasonId, type, gender',
  seasons: 'id, saveId, year',

  // Secondary entities
  staff: 'id, clubId, role',
  transfers: 'id, playerId, fromClubId, toClubId, date',
  finances: 'id, clubId, date',
  training_plans: 'id, clubId, weekId',
} as const
