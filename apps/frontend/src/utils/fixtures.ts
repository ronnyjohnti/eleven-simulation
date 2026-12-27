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

export interface MatchStep {
  key: string
  round: number
  /** Only in the phases of a cup that are played in several matchdays. */
  matchday?: number
  matches: Match[]
}

/** What is played together: a round of a league, a cup phase or a matchday of a group phase. */
export function matchSteps(matches: Match[]): MatchStep[] {
  const steps = new Map<string, MatchStep>()
  for (const match of matches) {
    const { round, matchday } = match
    const key = `${round}-${matchday ?? 0}`
    const step = steps.get(key)
    if (step) step.matches.push(match)
    else {
      steps.set(key, {
        key,
        round,
        ...(matchday === undefined ? {} : { matchday }),
        matches: [match],
      })
    }
  }
  return [...steps.values()].sort(
    (a, b) => a.round - b.round || (a.matchday ?? 0) - (b.matchday ?? 0),
  )
}

/** Index of the first step with a match left, or of the last one when everything was played. */
export function currentStepIndex(steps: MatchStep[]): number {
  const pending = steps.findIndex(({ matches }) =>
    matches.some((match) => match.status !== 'simulated'),
  )
  return pending >= 0 ? pending : steps.length - 1
}

/** Clubs of a group phase that did not qualify, once the next phases are known. */
function groupLosers(phaseClubs: Record<number, string[]>, round: number, playing: Set<string>) {
  const qualified = new Set(
    Object.entries(phaseClubs).flatMap(([phase, ids]) => (Number(phase) > round ? ids : [])),
  )
  return [...playing].filter((id) => !qualified.has(id))
}

/** Phases of a cup already drawn, each named after how many clubs were still in it. */
export function cupRounds(
  cup: Pick<Competition, 'clubIds' | 'phaseClubs'> & { rules?: Pick<Competition['rules'], 'cupPhases'> },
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
    const isGroupPhase = played.some(({ matchday }) => matchday !== undefined)
    const isOver = numbers.some((other) => other > number)
    const groupsOut =
      isGroupPhase && isOver ? groupLosers(cup.phaseClubs ?? {}, number, playing) : []
    const losers = new Set([
      ...groupsOut,
      ...ties.flatMap(({ decider, winnerId: winner }) =>
        winner ? [opponentId(decider, winner)] : [],
      ),
    ])
    alive = alive.filter((id) => !losers.has(id))
    return round
  })
}
