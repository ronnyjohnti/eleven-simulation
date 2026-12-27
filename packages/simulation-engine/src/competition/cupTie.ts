import type { Match, Player } from '@eleven/shared-types'
import { simulateShootout } from '../match/shootout'

/** First legs and matches of a group phase may end level. */
const decidesTie = (match: Match) => match.leg !== 1 && match.matchday === undefined

/** Goals of the whole tie, seen from the sides of its last match. There is no away goals rule. */
export function aggregateScore(
  match: Match,
  firstLeg?: Match | null,
): { home: number; away: number } | null {
  if (!match.result) return null
  return {
    home: match.result.homeGoals + (firstLeg?.result?.awayGoals ?? 0),
    away: match.result.awayGoals + (firstLeg?.result?.homeGoals ?? 0),
  }
}

/** Club that goes through; null after a first leg, or while penalties are still to be taken. */
export function tieWinnerId(match: Match, firstLeg?: Match | null): string | null {
  const total = aggregateScore(match, firstLeg)
  if (!total || !decidesTie(match) || match.status !== 'simulated') return null
  const { penalties } = match.result!
  const balance = total.home - total.away || (penalties ? penalties.home - penalties.away : 0)
  if (balance === 0) return null
  return balance > 0 ? match.homeClubId : match.awayClubId
}

/** A finished cup match, with the penalty shootout when the tie ended level. */
export function withShootout(match: Match, firstLeg?: Match | null, players?: Player[]): Match {
  const total = aggregateScore(match, firstLeg)
  if (!total || !decidesTie(match) || match.result?.penalties || total.home !== total.away) {
    return match
  }
  return { ...match, result: { ...match.result!, penalties: simulateShootout(match, players) } }
}

/** The matches that decide each tie: single matches and second legs. */
export function decidingMatches(matches: Match[]): Match[] {
  return matches.filter(decidesTie)
}
