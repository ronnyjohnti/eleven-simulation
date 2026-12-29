export const SCHEMA_VERSION = 9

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

export const SCHEMA_V4 = {
  ...SCHEMA_V3,
  transfer_watchlist: 'id, clubId, playerId, addedAt, [clubId+playerId]',
  transfer_obligations: 'id, debtorClubId, creditorClubId, status, [debtorClubId+status]',
} as const

export const SCHEMA_V5 = {
  ...SCHEMA_V4,
  inbox_messages: 'id, clubId, date, category, read, [clubId+read]',
} as const

export const SCHEMA_V6 = {
  ...SCHEMA_V5,
  venues: 'id',
} as const

export const SCHEMA_V7 = {
  ...SCHEMA_V6,
  // Every player is saved each week, and nobody searches them by age or nationality
  players: 'id, clubId',
  match_reports: 'id, competitionId',
  player_archives: 'id',
} as const

export const SCHEMA_V9 = {
  ...SCHEMA_V7,
  // Players lent to other clubs, found by the club that owns them
  players: `${SCHEMA_V7.players}, loan.loanedFromClubId`,
}
