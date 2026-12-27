import type { Competition, Match } from '@eleven/shared-types'
import { decidingMatches, getCupStage, tieWinnerId, type CupStage } from '@eleven/simulation-engine'

export type MatchOutcome = 'win' | 'draw' | 'loss'

export interface ClubRecord {
  played: number
  won: number
  drawn: number
  lost: number
  goalsFor: number
  goalsAgainst: number
}

export interface MonthGroup {
  /** `2025-01` */
  key: string
  matches: Match[]
}

export interface CalendarDay {
  /** `2025-01-31` */
  key: string
  day: number
  inMonth: boolean
}

export interface CupTie {
  /** The single match, or the second leg. */
  decider: Match
  firstLeg: Match | null
  winnerId: string | null
}

export interface CupRound {
  number: number
  stage: CupStage
  matches: Match[]
  ties: CupTie[]
  /** Clubs still in the cup that do not play this round. */
  byeClubIds: string[]
}

export function sortByDate(matches: Match[]): Match[] {
  return [...matches].sort((a, b) => Date.parse(a.date) - Date.parse(b.date))
}

export function isHomeClub(match: Match, clubId: string): boolean {
  return match.homeClubId === clubId
}

export function opponentId(match: Match, clubId: string): string {
  return isHomeClub(match, clubId) ? match.awayClubId : match.homeClubId
}

/** Club that won the match, on penalties if needed; null for a draw or a match not played yet. */
export function winnerId(match: Match): string | null {
  if (match.status !== 'simulated' || !match.result) return null
  const { homeGoals, awayGoals, penalties } = match.result
  // A second leg may be won in the match and lost in the shootout, which is what counts
  const balance = penalties ? penalties.home - penalties.away : homeGoals - awayGoals
  if (balance === 0) return null
  return balance > 0 ? match.homeClubId : match.awayClubId
}

export function matchOutcome(match: Match, clubId: string): MatchOutcome | null {
  if (match.status !== 'simulated' || !match.result) return null
  const winner = winnerId(match)
  if (!winner) return 'draw'
  return winner === clubId ? 'win' : 'loss'
}

export function clubRecord(matches: Match[], clubId: string): ClubRecord {
  const record = { played: 0, won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0 }
  for (const match of matches) {
    const outcome = matchOutcome(match, clubId)
    if (!outcome || !match.result) continue
    const { homeGoals, awayGoals } = match.result
    const home = isHomeClub(match, clubId)
    record.played += 1
    record.won += outcome === 'win' ? 1 : 0
    record.drawn += outcome === 'draw' ? 1 : 0
    record.lost += outcome === 'loss' ? 1 : 0
    record.goalsFor += home ? homeGoals : awayGoals
    record.goalsAgainst += home ? awayGoals : homeGoals
  }
  return record
}

/** Latest played matches of a club, oldest first. */
export function recentMatches(matches: Match[], clubId: string, count = 5): Match[] {
  return sortByDate(
    matches.filter(
      (match) =>
        (match.homeClubId === clubId || match.awayClubId === clubId) &&
        matchOutcome(match, clubId) !== null,
    ),
  ).slice(-count)
}

export function groupByMonth(matches: Match[]): MonthGroup[] {
  const groups = new Map<string, Match[]>()
  for (const match of sortByDate(matches)) {
    const key = match.date.slice(0, 7)
    groups.set(key, [...(groups.get(key) ?? []), match])
  }
  return [...groups].map(([key, items]) => ({ key, matches: items }))
}

export function shiftMonth(month: string, amount: number): string {
  const date = new Date(`${month}-01T00:00:00.000Z`)
  date.setUTCMonth(date.getUTCMonth() + amount)
  return date.toISOString().slice(0, 7)
}

/** Whole weeks that cover a month. `firstWeekday` is 0 for Sunday and 1 for Monday. */
export function monthDays(month: string, firstWeekday: number): CalendarDay[] {
  const cursor = new Date(`${month}-01T00:00:00.000Z`)
  cursor.setUTCDate(1 - ((cursor.getUTCDay() - firstWeekday + 7) % 7))
  const days: CalendarDay[] = []
  do {
    for (let i = 0; i < 7; i++) {
      const key = cursor.toISOString().slice(0, 10)
      days.push({ key, day: cursor.getUTCDate(), inMonth: key.startsWith(month) })
      cursor.setUTCDate(cursor.getUTCDate() + 1)
    }
  } while (cursor.toISOString().slice(0, 7) === month)
  return days
}

/** Round being played: the first with a match left, or the last one of a finished competition. */
export function currentRoundNumber(matches: Match[]): number | null {
  if (matches.length === 0) return null
  const pending = matches.filter((match) => match.status !== 'simulated')
  return pending.length > 0
    ? Math.min(...pending.map((match) => match.round))
    : Math.max(...matches.map((match) => match.round))
}

/** Rounds of a knockout already drawn, each named after how many clubs were still in it. */
export function cupRounds(
  cup: Pick<Competition, 'clubIds'> & { rules?: Pick<Competition['rules'], 'cupPhases'> },
  matches: Match[],
): CupRound[] {
  let alive = [...cup.clubIds]
  const byId = new Map(matches.map((match) => [match.id, match]))
  const numbers = [...new Set(matches.map((match) => match.round))].sort((a, b) => a - b)
  return numbers.map((number) => {
    const played = matches.filter((match) => match.round === number)
    const playing = new Set(played.flatMap((match) => [match.homeClubId, match.awayClubId]))
    const ties = decidingMatches(played).map((decider): CupTie => {
      const firstLeg = byId.get(decider.firstLegId ?? '') ?? null
      return { decider, firstLeg, winnerId: tieWinnerId(decider, firstLeg) }
    })
    const round: CupRound = {
      number,
      stage: getCupStage(cup, number),
      matches: played,
      ties,
      byeClubIds: alive.filter((id) => !playing.has(id)),
    }
    const losers = new Set(
      ties.flatMap(({ decider, winnerId: winner }) =>
        winner ? [opponentId(decider, winner)] : [],
      ),
    )
    alive = alive.filter((id) => !losers.has(id))
    return round
  })
}
