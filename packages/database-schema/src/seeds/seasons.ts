import type { CompetitionSeason } from '@eleven/shared-types'

const EUROPE = { start: '07-01', firstMatch: '08-15', lastMatch: '05-24' }

/** Real dates of each league, in 2026 for the ones of the calendar year and in 2025/26 for the others. */
export const LEAGUE_SEASONS: Record<string, CompetitionSeason> = {
  'br-serie-a': { start: '01-01', firstMatch: '01-28', lastMatch: '12-02' },
  'br-serie-b': { start: '01-01', firstMatch: '03-01', lastMatch: '11-28' },
  'arg-primera': { start: '01-01', firstMatch: '01-22', lastMatch: '12-13' },
  'eng-premier-league': EUROPE,
  'esp-la-liga': EUROPE,
  'ita-serie-a': { ...EUROPE, firstMatch: '08-23' },
  'ger-bundesliga': { ...EUROPE, firstMatch: '08-22', lastMatch: '05-16' },
  'fra-ligue-1': { ...EUROPE, lastMatch: '05-16' },
}
