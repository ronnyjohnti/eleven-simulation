export const SCHEMA_VERSION = 3

export const SCHEMA_V1 = {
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
  tactics: 'id, clubId',
  transfer_offers: 'id, playerId, fromClubId, toClubId, status',
} as const

export const SCHEMA_V2 = {
  ...SCHEMA_V1,
  scout_reports: 'id, clubId, playerId',
  youth_players: 'id, clubId',
} as const

export const SCHEMA_V3 = {
  ...SCHEMA_V2,
  matches: 'id, competitionId, date, homeClubId, awayClubId, status',
  training_plans: 'id, [clubId+weekId]',
  transfer_offers: 'id, playerId, fromClubId, toClubId, status',
} as const
