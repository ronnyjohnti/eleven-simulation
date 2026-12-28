import type { Competition, Match } from '@eleven/shared-types'
import { leagueRounds } from '../calendar'
import { matchClubIds } from '../calendar/userMatch'

/** The semi-finals and the final of a cup. */
const DECIDING_PHASES = 2
const LAST_ROUNDS = 3
const TOP_OF_THE_TABLE = 4
/** Before this many matches the top of the table says nothing. */
const MATCHES_TO_JUDGE = 10

/** Whether a match is one of those that decide a season, where not every player is the same. */
export function isBigMatch(match: Match, competition: Competition | undefined): boolean {
  if (!competition) return false
  if (competition.type === 'cup') {
    const phases = competition.rules.cupPhases?.length ?? 0
    return phases > DECIDING_PHASES && match.round > phases - DECIDING_PHASES
  }
  const standings = competition.standings ?? []
  const played = Math.max(0, ...standings.map((row) => row.played))
  if (played < MATCHES_TO_JUDGE) return false
  const rounds = leagueRounds(competition.clubIds.length, competition.rules.turns)
  if (match.round > rounds - LAST_ROUNDS) return true
  const top = standings.slice(0, TOP_OF_THE_TABLE).map(({ clubId }) => clubId)
  return Object.values(matchClubIds(match)).every((id) => top.includes(id))
}
