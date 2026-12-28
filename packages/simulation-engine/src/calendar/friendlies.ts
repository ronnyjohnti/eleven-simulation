import type { Club, Match } from '@eleven/shared-types'
import { hashSeed } from '../transfer/dates'
import { advanceDateByDaysUtc } from '../utils/date'

/** Friendlies belong to no competition: no table, records, suspensions or prizes. */
export const FRIENDLY_COMPETITION_ID = 'friendly'
/** How far ahead friendlies are arranged. */
const WEEKS_AHEAD = 12
const DAY_OF_THE_WEEK = 3
export const MAX_SCHEDULED_FRIENDLIES = 6
/** Bigger clubs than this do not come to play. */
const MAX_REPUTATION_GAP = 15

export const isFriendly = ({ competitionId }: Pick<Match, 'competitionId'>): boolean =>
  competitionId === FRIENDLY_COMPETITION_ID

const plays = (match: Match, clubId: string) =>
  match.homeClubId === clubId || match.awayClubId === clubId

/** Whether the club has something to play in the week that begins on a day. */
function isBusy(matches: Match[], clubId: string, weekStart: string): boolean {
  const start = Date.parse(weekStart)
  const end = Date.parse(advanceDateByDaysUtc(weekStart, 7))
  return matches.some((match) => {
    const date = Date.parse(match.date)
    return plays(match, clubId) && date >= start && date < end
  })
}

/** Beginning of the coming weeks in which the club has no match. */
export function freeWeeks(matches: Match[], clubId: string, currentDate: string): string[] {
  return Array.from({ length: WEEKS_AHEAD }, (_, week) =>
    advanceDateByDaysUtc(currentDate, week * 7),
  ).filter((week) => !isBusy(matches, clubId, week))
}

/** Clubs that would play a friendly in a week. */
export function friendlyOpponents(
  club: Pick<Club, 'id' | 'reputation'>,
  clubs: Club[],
  matches: Match[],
  week: string,
): Club[] {
  return clubs.filter(
    ({ id, reputation }) =>
      id !== club.id &&
      reputation <= club.reputation + MAX_REPUTATION_GAP &&
      !isBusy(matches, id, week),
  )
}

export function createFriendly(input: {
  homeClubId: string
  awayClubId: string
  week: string
  seasonId: string
}): Match {
  const { homeClubId, awayClubId, week, seasonId } = input
  const date = advanceDateByDaysUtc(week, DAY_OF_THE_WEEK)
  const id = `friendly_${date.slice(0, 10)}_${homeClubId}_${awayClubId}`
  return {
    id,
    competitionId: FRIENDLY_COMPETITION_ID,
    seasonId,
    round: 0,
    homeClubId,
    awayClubId,
    date,
    status: 'scheduled',
    seed: hashSeed(id),
  }
}
