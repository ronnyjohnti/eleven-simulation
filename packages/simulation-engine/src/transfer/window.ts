import type { Club, Competition, TransferWindow } from '@eleven/shared-types'
import { currentSeasonCompetitions } from '../competition/currentSeason'
import { seasonOf } from '../competition/seasonDates'
import { toCareerDateKey } from './dates'

/** Used by the leagues whose base does not say when their clubs may register players. */
const CALENDAR_YEAR_WINDOWS: TransferWindow[] = [
  { start: '01-01', end: '03-05' },
  { start: '07-10', end: '09-02' },
]
const SPLIT_YEAR_WINDOWS: TransferWindow[] = [
  { start: '06-15', end: '09-01' },
  { start: '01-01', end: '02-02' },
]

export interface TransferWindowStatus {
  isOpen: boolean
  /** Last day of the open window, or first day of the next one. */
  changesOn: string
}

/** Windows of a season, by whether it passes from one year to the next. */
export function defaultTransferWindows(
  season: Parameters<typeof seasonOf>[0]['rules']['season'],
): TransferWindow[] {
  const { start, lastMatch } = seasonOf({ rules: { season } } as Pick<Competition, 'rules'>)
  return lastMatch !== undefined && lastMatch < start ? SPLIT_YEAR_WINDOWS : CALENDAR_YEAR_WINDOWS
}

export function transferWindowsOf(league: Competition | undefined): TransferWindow[] {
  if (!league) return CALENDAR_YEAR_WINDOWS
  const own = league.rules.transferWindows as TransferWindow[] | undefined
  return own?.length ? own : defaultTransferWindows(league.rules.season)
}

const isInside = ({ start, end }: TransferWindow, day: string) =>
  start <= end ? day >= start && day <= end : day >= start || day <= end

export function getTransferWindow(windows: TransferWindow[], date: string): TransferWindowStatus {
  const today = toCareerDateKey(date)
  const year = Number(today.slice(0, 4))
  const day = today.slice(5)
  const next = (monthDay: string) => `${monthDay >= day ? year : year + 1}-${monthDay}`
  const open = windows.filter((window) => isInside(window, day))
  return open.length > 0
    ? { isOpen: true, changesOn: open.map(({ end }) => next(end)).sort().at(-1)! }
    : { isOpen: false, changesOn: windows.map(({ start }) => next(start)).sort()[0] ?? today }
}

/** The window of the league of each club; the ones without a league follow their country. */
export function transferWindowOfClubs(
  competitions: Competition[],
  date: string,
): (club: Pick<Club, 'id' | 'countryCode'>) => TransferWindowStatus {
  const leagues = currentSeasonCompetitions(competitions).filter(({ type }) => type === 'league')
  const byClub = new Map(leagues.flatMap((league) => league.clubIds.map((id) => [id, league])))
  const byCountry = new Map(leagues.map((league) => [league.country, league]))
  const statuses = new Map<Competition | undefined, TransferWindowStatus>()
  return (club) => {
    const league = byClub.get(club.id) ?? byCountry.get(club.countryCode)
    const known = statuses.get(league) ?? getTransferWindow(transferWindowsOf(league), date)
    statuses.set(league, known)
    return known
  }
}
