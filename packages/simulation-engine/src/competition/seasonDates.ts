import type { Competition, CompetitionSeason, Match } from '@eleven/shared-types'
import { baseCompetitionId } from './currentSeason'

const DAY_MS = 24 * 60 * 60 * 1000
const WEEK_MS = 7 * DAY_MS

/** Competitions of older saves and databases follow the calendar year. */
export const DEFAULT_SEASON: CompetitionSeason = { start: '01-05' }

export const seasonOf = (competition: Pick<Competition, 'rules'>): CompetitionSeason =>
  competition.rules.season ?? DEFAULT_SEASON

/** Seasons that pass from one year to the next have days in both: the ones before the start. */
function dayInSeason(season: CompetitionSeason, year: number, monthDay: string): Date {
  const calendarYear = monthDay < season.start ? year + 1 : year
  return new Date(`${calendarYear}-${monthDay}T00:00:00.000Z`)
}

export const seasonStart = (season: CompetitionSeason, year: number) =>
  dayInSeason(season, year, season.start)

/** The first day on or after `target` on the weekday of the career, where each week begins. */
export function alignToCareerWeek(target: Date, careerDate: string | Date): Date {
  const origin = new Date(careerDate).getTime()
  return new Date(origin + Math.ceil((target.getTime() - origin) / WEEK_MS) * WEEK_MS)
}

export function firstMatchDate(
  season: CompetitionSeason,
  year: number,
  careerDate: string | Date,
): Date {
  return alignToCareerWeek(
    dayInSeason(season, year, season.firstMatch ?? season.start),
    careerDate,
  )
}

export function lastMatchDate(season: CompetitionSeason, year: number): Date | undefined {
  return season.lastMatch ? dayInSeason(season, year, season.lastMatch) : undefined
}

/** Year in which the edition in progress on a date began, or the latest one that was played. */
export function editionYear(season: CompetitionSeason, date: string | Date): number {
  const day = new Date(date)
  let year = day.getUTCFullYear()
  if (seasonStart(season, year) > day) year -= 1
  const interval = Math.max(1, season.everyYears ?? 1)
  const offset = (year - (season.editionYear ?? year)) % interval
  return year - ((offset + interval) % interval)
}

export const nextEditionYear = (competition: Competition) =>
  Number(competition.seasonId) + Math.max(1, seasonOf(competition).everyYears ?? 1)

/** `2025/26` for an edition whose matches pass from one year to the next. */
export function seasonLabel(competition: Pick<Competition, 'seasonId' | 'rules'>): string {
  const { start, lastMatch } = seasonOf(competition)
  const year = Number(competition.seasonId)
  if (!lastMatch || lastMatch >= start || !Number.isFinite(year)) return competition.seasonId
  return `${year}/${String((year + 1) % 100).padStart(2, '0')}`
}

export function matchesByCompetition(matches: Match[]): Map<string, Match[]> {
  const byId = new Map<string, Match[]>()
  for (const match of matches) {
    const list = byId.get(match.competitionId)
    if (list) list.push(match)
    else byId.set(match.competitionId, [match])
  }
  return byId
}

export function isEditionOver(competition: Competition, matches: Match[] = []): boolean {
  return (
    Boolean(competition.championId) ||
    matches.every((match) => match.status === 'simulated' && match.result)
  )
}

/**
 * Competitions, among the current editions, whose next season begins by the given date. One still
 * being played waits for its last match, and the leagues of a country, which swap clubs, wait for
 * each other.
 */
export function competitionsToRenew(
  current: Competition[],
  matches: Map<string, Match[]>,
  date: string,
): Competition[] {
  const isDue = (competition: Competition) =>
    seasonStart(seasonOf(competition), nextEditionYear(competition)).getTime() <=
      Date.parse(date) && isEditionOver(competition, matches.get(competition.id))
  const late = new Set(
    current.flatMap((item) => (item.type === 'league' && !isDue(item) ? [item.country] : [])),
  )
  return current.filter(
    (item) => isDue(item) && !(item.type === 'league' && item.country && late.has(item.country)),
  )
}

/** Editions of a competition, the latest first. */
export function editionsOf(competitions: Competition[], id: string): Competition[] {
  return competitions
    .filter((item) => baseCompetitionId(item.id) === id)
    .sort((a, b) => b.seasonId.localeCompare(a.seasonId))
}
