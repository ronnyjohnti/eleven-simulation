import type { Competition, Match, Player, Standing } from '@eleven/shared-types'
import { calculateMatchRating, calculateStandings, phaseKind } from '@eleven/simulation-engine'

export type StandingsSide = 'all' | 'home' | 'away'

export interface CompetitionTotals {
  played: number
  total: number
  goals: number
  goalsPerMatch: number
  yellowCards: number
  redCards: number
  homeWinPct: number
  drawPct: number
  awayWinPct: number
  biggestWin: Match | null
  mostGoals: Match | null
}

export interface PlayerCompetitionStats {
  playerId: string
  name: string
  clubId: string | null
  appearances: number
  goals: number
  assists: number
  yellowCards: number
  redCards: number
  rating: number
}

export interface ClubCompetitionStats {
  clubId: string
  played: number
  goalsFor: number
  goalsAgainst: number
  cleanSheets: number
  yellowCards: number
  redCards: number
}

const playedOnly = (matches: Match[]) =>
  matches.filter((match) => match.status === 'simulated' && match.result)

function best(matches: Match[], score: (match: Match) => number): Match | null {
  return matches.reduce<Match | null>(
    (top, match) => (!top || score(match) > score(top) ? match : top),
    null,
  )
}

export function competitionTotals(matches: Match[]): CompetitionTotals {
  const played = playedOnly(matches)
  const goalsOf = (match: Match) => match.result!.homeGoals + match.result!.awayGoals
  const marginOf = (match: Match) => Math.abs(match.result!.homeGoals - match.result!.awayGoals)
  const countEvents = (type: string) =>
    played.reduce((sum, m) => sum + (m.events ?? []).filter((event) => event.type === type).length, 0)
  const pct = (count: number) => (played.length ? Math.round((count / played.length) * 100) : 0)

  const goals = played.reduce((sum, match) => sum + goalsOf(match), 0)
  const homeWinPct = pct(played.filter((m) => m.result!.homeGoals > m.result!.awayGoals).length)
  const drawPct = pct(played.filter((m) => m.result!.homeGoals === m.result!.awayGoals).length)
  const widest = best(played, (match) => marginOf(match) * 100 + goalsOf(match))
  return {
    played: played.length,
    total: matches.length,
    goals,
    goalsPerMatch: played.length ? goals / played.length : 0,
    yellowCards: countEvents('yellow_card'),
    redCards: countEvents('red_card'),
    homeWinPct,
    drawPct,
    awayWinPct: played.length ? 100 - homeWinPct - drawPct : 0,
    biggestWin: widest && marginOf(widest) > 0 ? widest : null,
    mostGoals: best(played, goalsOf),
  }
}

/** League table, or the table that counts only what each club did at home or away. */
export function standingsBySide(
  competition: Pick<Competition, 'clubIds' | 'rules'>,
  matches: Match[],
  side: StandingsSide,
): Standing[] {
  // Clubs outside the list are ignored, so hiding one side leaves only the other one's numbers
  const counted = playedOnly(matches).map((match) => {
    if (side === 'home') return { ...match, awayClubId: '' }
    if (side === 'away') return { ...match, homeClubId: '' }
    return match
  })
  return calculateStandings(counted, competition.clubIds, competition.rules.pointsForWin)
}

/** Places each club gained (positive) or lost since the previous round. */
export function rankChanges(
  competition: Pick<Competition, 'clubIds' | 'rules'>,
  matches: Match[],
): Record<string, number> {
  const played = playedOnly(matches)
  const lastRound = Math.max(0, ...played.map((match) => match.round))
  if (lastRound < 2) return {}
  const before = standingsBySide(
    competition,
    played.filter((match) => match.round < lastRound),
    'all',
  )
  const previousRank = new Map(before.map((row, index) => [row.clubId, index]))
  return Object.fromEntries(
    standingsBySide(competition, played, 'all').map((row, index) => [
      row.clubId,
      (previousRank.get(row.clubId) ?? index) - index,
    ]),
  )
}

export function playerCompetitionStats(
  matches: Match[],
  players: Map<string, Player>,
): PlayerCompetitionStats[] {
  const stats = new Map<string, PlayerCompetitionStats & { ratingSum: number }>()
  for (const match of playedOnly(matches)) {
    for (const item of match.playerPerformances ?? []) {
      const player = players.get(item.playerId)
      if (!player || item.minutesPlayed <= 0) continue
      const row = stats.get(item.playerId) ?? {
        playerId: item.playerId,
        name: player.displayName || player.name,
        clubId: player.clubId,
        appearances: 0,
        goals: 0,
        assists: 0,
        yellowCards: 0,
        redCards: 0,
        rating: 0,
        ratingSum: 0,
      }
      const assists = item.assists ?? 0
      const { homeGoals, awayGoals } = match.result!
      const isHome = item.isHome ?? player.clubId === match.homeClubId
      const rating =
        item.rating ??
        calculateMatchRating(
          player,
          item,
          isHome
            ? { scored: homeGoals, conceded: awayGoals }
            : { scored: awayGoals, conceded: homeGoals },
        )
      row.appearances += 1
      row.goals += item.goals
      row.assists += assists
      row.yellowCards += item.yellowCards
      row.redCards += item.redCards
      row.ratingSum += rating
      row.rating = row.ratingSum / row.appearances
      stats.set(item.playerId, row)
    }
  }
  return [...stats.values()]
}

export function clubCompetitionStats(matches: Match[], clubIds: string[]): ClubCompetitionStats[] {
  const played = playedOnly(matches)
  return clubIds.map((clubId) => {
    const own = played.filter((m) => m.homeClubId === clubId || m.awayClubId === clubId)
    const conceded = own.map((m) =>
      m.homeClubId === clubId ? m.result!.awayGoals : m.result!.homeGoals,
    )
    const scored = own.map((m) =>
      m.homeClubId === clubId ? m.result!.homeGoals : m.result!.awayGoals,
    )
    const cards = (type: string) =>
      own.reduce(
        (sum, m) => sum + (m.events ?? []).filter((e) => e.type === type && e.clubId === clubId).length,
        0,
      )
    const sum = (values: number[]) => values.reduce((total, value) => total + value, 0)
    return {
      clubId,
      played: own.length,
      goalsFor: sum(scored),
      goalsAgainst: sum(conceded),
      cleanSheets: conceded.filter((goals) => goals === 0).length,
      yellowCards: cards('yellow_card'),
      redCards: cards('red_card'),
    }
  })
}

/** Key of the text that names the format; large leagues meet only once in the season. */
export function competitionFormat(
  competition: Pick<Competition, 'type' | 'clubIds' | 'rounds'> & {
    rules?: Pick<Competition['rules'], 'cupPhases'>
  },
): 'knockout' | 'groupsKnockout' | 'roundRobin' | 'singleRoundRobin' {
  if (competition.type === 'cup') {
    const phases = competition.rules?.cupPhases ?? []
    return phases.some((phase) => phaseKind(phase) !== 'knockout') ? 'groupsKnockout' : 'knockout'
  }
  const { clubIds, rounds } = competition
  return rounds.length > 0 && rounds.length <= clubIds.length ? 'singleRoundRobin' : 'roundRobin'
}
