import type { Competition, Match, MatchResult, MatchStats, Round } from '@eleven/shared-types'
import { SeededRandom } from '../utils/rng'

export interface CupTieResolution {
  winnerSide: 'home' | 'away'
  penalties?: { home: number; away: number }
}

export interface CupRoundAdvanceResult {
  ready: boolean
  finished: boolean
  championId?: string
  round?: Round
  newMatches?: Match[]
  updatedMatches?: Match[]
}

function emptyMatchStats(): MatchStats {
  return {
    homePossession: 50,
    awayPossession: 50,
    homeShots: 0,
    awayShots: 0,
    homeShotsOnTarget: 0,
    awayShotsOnTarget: 0,
    homeFouls: 0,
    awayFouls: 0,
    homeYellowCards: 0,
    awayYellowCards: 0,
    homeRedCards: 0,
    awayRedCards: 0,
    homexG: 0,
    awayxG: 0,
  }
}

function defaultTactics() {
  return {
    formation: '4-3-3' as const,
    style: 'balanced' as const,
    instructions: [],
    lineup: [],
    substitutes: [],
  }
}

/**
 * Resolves the winner of a single-leg knockout match.
 * If the match ended in a draw, simulates a deterministic penalty shootout.
 */
export function resolveKnockoutWinner(result: MatchResult, seed: number): CupTieResolution {
  if (result.homeGoals > result.awayGoals) {
    return { winnerSide: 'home' }
  }
  if (result.awayGoals > result.homeGoals) {
    return { winnerSide: 'away' }
  }
  if (result.penalties) {
    return {
      winnerSide: result.penalties.home > result.penalties.away ? 'home' : 'away',
      penalties: result.penalties,
    }
  }

  const rng = new SeededRandom(seed ^ 0x9e3779b9)
  let homePens = 0
  let awayPens = 0
  for (let i = 0; i < 5; i++) {
    if (rng.next() < 0.78) homePens++
    if (rng.next() < 0.78) awayPens++
  }
  while (homePens === awayPens) {
    const h = rng.next() < 0.75
    const a = rng.next() < 0.75
    if (h) homePens++
    if (a) awayPens++
  }

  return {
    winnerSide: homePens > awayPens ? 'home' : 'away',
    penalties: { home: homePens, away: awayPens },
  }
}

/**
 * Generates a knockout cup draw for a given list of clubs.
 * If the number of clubs is not a power of 2, schedules a preliminary round for the
 * excess teams while the top-seeded clubs receive a bye to round 2.
 */
export function generateCupDraw(
  clubIds: string[],
  startDate: Date,
  seed: number,
  roundNumber = 1,
  competitionId = 'br-copa',
): { round: Round; matches: Match[] } {
  if (clubIds.length < 2) {
    return { round: { number: roundNumber, matchIds: [] }, matches: [] }
  }

  const prevPowerOf2 = 2 ** Math.floor(Math.log2(clubIds.length))
  const excess = clubIds.length - prevPowerOf2
  const participants =
    roundNumber === 1 && excess > 0 ? clubIds.slice(clubIds.length - excess * 2) : [...clubIds]

  const rng = new SeededRandom(seed + roundNumber * 101)
  const shuffled = [...participants]
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = rng.nextInt(0, i)
    const tmp = shuffled[i]!
    shuffled[i] = shuffled[j]!
    shuffled[j] = tmp
  }

  const dateIso = startDate.toISOString()
  const matches: Match[] = []
  const matchIds: string[] = []

  for (let i = 0; i + 1 < shuffled.length; i += 2) {
    const homeClubId = shuffled[i]!
    const awayClubId = shuffled[i + 1]!
    const id = `${competitionId}_r${roundNumber}_${homeClubId}_${awayClubId}`
    matchIds.push(id)
    matches.push({
      id,
      competitionId,
      round: roundNumber,
      homeClubId,
      awayClubId,
      date: dateIso,
      status: 'scheduled',
      events: [],
      tactics: {
        home: defaultTactics(),
        away: defaultTactics(),
      },
      stats: emptyMatchStats(),
      seed: (seed + roundNumber * 997 + i * 31) >>> 0,
    })
  }

  return {
    round: { number: roundNumber, matchIds },
    matches,
  }
}

/**
 * Checks if the current round of a knockout cup is complete and advances to the next round
 * (or declares the champion if the final was played).
 */
export function advanceCupRound(
  competition: Competition,
  existingMatches: Match[],
  nextDate: Date,
  seed: number,
): CupRoundAdvanceResult {
  if (competition.type !== 'cup' || competition.rounds.length === 0) {
    return { ready: false, finished: false }
  }
  if (competition.championId) {
    return { ready: true, finished: true, championId: competition.championId }
  }

  const latestRound = competition.rounds[competition.rounds.length - 1]!
  const matchById = new Map(existingMatches.map((m) => [m.id, m]))
  const roundMatches = latestRound.matchIds
    .map((id) => matchById.get(id))
    .filter((m): m is Match => Boolean(m))

  if (roundMatches.length === 0 || roundMatches.some((m) => m.status !== 'simulated' || !m.result)) {
    return { ready: false, finished: false }
  }

  const updatedMatches: Match[] = []
  const roundWinners: string[] = []

  for (const match of roundMatches) {
    const res = resolveKnockoutWinner(match.result!, match.seed)
    const winnerId = res.winnerSide === 'home' ? match.homeClubId : match.awayClubId
    roundWinners.push(winnerId)
    if (res.penalties && !match.result!.penalties) {
      updatedMatches.push({
        ...match,
        result: {
          ...match.result!,
          penalties: res.penalties,
        },
      })
    }
  }

  // Include clubs in competition.clubIds that haven't played yet (first-round byes)
  const playedClubIds = new Set<string>()
  const editionMatchIds = new Set(competition.rounds.flatMap((round) => round.matchIds))
  for (const m of existingMatches) {
    if (!editionMatchIds.has(m.id)) continue
    playedClubIds.add(m.homeClubId)
    playedClubIds.add(m.awayClubId)
  }
  const byeClubs = competition.clubIds.filter((id) => !playedClubIds.has(id))
  const advancing = [...byeClubs, ...roundWinners]

  if (advancing.length === 1) {
    const championId = advancing[0]
    return {
      ready: true,
      finished: true,
      ...(championId ? { championId } : {}),
      updatedMatches,
    }
  }

  const nextRoundNumber = latestRound.number + 1
  const draw = generateCupDraw(advancing, nextDate, seed, nextRoundNumber, competition.id)

  return {
    ready: true,
    finished: false,
    round: draw.round,
    newMatches: draw.matches,
    updatedMatches,
  }
}
