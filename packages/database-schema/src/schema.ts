export const SCHEMA_VERSION = 1

export const SCHEMA_V1 = {
  // Core save data
  saves: 'id, updatedAt',

  // Domain entities
  players: 'id, clubId, nationality, age',
  clubs: 'id, competitionId, gender',
  matches: 'id, competitionId, date, homeClubId, awayClubId',
  competitions: 'id, seasonId, type, gender',
  seasons: 'id, saveId, year',

  // Secondary entities
  staff: 'id, clubId, role',
  transfers: 'id, playerId, fromClubId, toClubId, date',
  finances: 'id, clubId, date',
  training_plans: 'id, clubId, weekId',
} as const
