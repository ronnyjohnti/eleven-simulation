import type { Competition, Match, MatchStats, Round } from '@eleven/shared-types'
import { SeededRandom } from '../utils/rng'
import { pairByRegion, type StateOf } from './cupPairing'
import { decidingMatches, tieWinnerId, withShootout } from './cupTie'

export type CupStage = 'final' | 'semiFinal' | 'quarterFinal' | 'roundOf16' | 'round'

export interface CupRoundAdvanceResult {
  ready: boolean
  finished: boolean
  championId?: string
  round?: Round
  newMatches?: Match[]
  updatedMatches?: Match[]
}

const DAY_MS = 24 * 60 * 60 * 1000
export const WEEK_MS = 7 * DAY_MS
/** From this many clubs on, cups without defined phases are played home and away until the final. */
const TWO_LEGGED_CLUBS = 32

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

/** Name of a phase, by how many clubs are still in the cup when it starts. */
export function getCupStage(
  cup: Pick<Competition, 'clubIds'> & { rules?: Pick<Competition['rules'], 'cupPhases'> },
  round: number,
): CupStage {
  const phases = cup.rules?.cupPhases?.length ?? Math.ceil(Math.log2(cup.clubIds.length))
  const stages: CupStage[] = ['final', 'semiFinal', 'quarterFinal', 'roundOf16']
  return stages[phases - round] ?? 'round'
}

export interface CupDrawOptions {
  /** No byes in the first round: who enters later was already left out. */
  everyonePlays?: boolean
  /** Day of the second legs; without it, ties are a single match. */
  secondLegDate?: Date
  /** Pairs clubs that are close to each other. */
  region?: { stateOf: StateOf; avoidSameState?: boolean }
}

/** The return match of a tie, at the other club's ground. */
function secondLegOf(firstLeg: Match, date: Date): Match {
  return {
    ...firstLeg,
    id: `${firstLeg.competitionId}_r${firstLeg.round}_${firstLeg.awayClubId}_${firstLeg.homeClubId}`,
    leg: 2,
    firstLegId: firstLeg.id,
    homeClubId: firstLeg.awayClubId,
    awayClubId: firstLeg.homeClubId,
    date: date.toISOString(),
    seed: (firstLeg.seed + 7919) >>> 0,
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
  options: CupDrawOptions = {},
): { round: Round; matches: Match[] } {
  if (clubIds.length < 2) {
    return { round: { number: roundNumber, matchIds: [] }, matches: [] }
  }

  const prevPowerOf2 = 2 ** Math.floor(Math.log2(clubIds.length))
  const excess = clubIds.length - prevPowerOf2
  const { region, secondLegDate } = options
  const participants =
    !options.everyonePlays && roundNumber === 1 && excess > 0
      ? clubIds.slice(clubIds.length - excess * 2)
      : [...clubIds]

  const rng = new SeededRandom(seed + roundNumber * 101)
  const drawn = region
    ? pairByRegion(participants, rng, region.stateOf, region.avoidSameState ?? false)
    : rng.shuffle(participants)

  const matches: Match[] = []
  for (let i = 0; i + 1 < drawn.length; i += 2) {
    const homeClubId = drawn[i]!
    const awayClubId = drawn[i + 1]!
    const match: Match = {
      id: `${competitionId}_r${roundNumber}_${homeClubId}_${awayClubId}`,
      competitionId,
      round: roundNumber,
      ...(secondLegDate ? { leg: 1 as const } : {}),
      homeClubId,
      awayClubId,
      date: startDate.toISOString(),
      status: 'scheduled',
      events: [],
      tactics: {
        home: defaultTactics(),
        away: defaultTactics(),
      },
      stats: emptyMatchStats(),
      seed: (seed + roundNumber * 997 + i * 31) >>> 0,
    }
    matches.push(match, ...(secondLegDate ? [secondLegOf(match, secondLegDate)] : []))
  }

  return { round: { number: roundNumber, matchIds: matches.map(({ id }) => id) }, matches }
}

/** Dates of a phase, never before `earliest`: a late phase moves both legs together. */
function phaseDates(
  cup: Competition,
  round: number,
  matches: Match[],
  earliest: Date,
): Date[] | null {
  const phases = cup.rules.cupPhases
  const phase = phases?.[round - 1]
  if (!phase) return null
  const start = Math.min(...matches.map((match) => Date.parse(match.date)))
  // The first phase may itself start after week 0
  const season = start - (phases?.[0]?.weeks[0] ?? 0) * WEEK_MS
  const planned = season + phase.weeks[0] * WEEK_MS
  const late = Math.max(0, Math.ceil((earliest.getTime() - planned) / WEEK_MS)) * WEEK_MS
  return phase.weeks.map((week) => new Date(season + week * WEEK_MS + late))
}

export interface CupAdvanceOptions {
  /** Phases with their own dates are never drawn for before this day. */
  earliestDate?: Date
  stateOf?: StateOf
}

/**
 * Checks if the current round of a knockout cup is complete and advances to the next round
 * (or declares the champion if the final was played). `nextDate` is used by cups without
 * defined phases.
 */
export function advanceCupRound(
  competition: Competition,
  existingMatches: Match[],
  nextDate: Date,
  seed: number,
  { earliestDate = nextDate, stateOf = () => undefined }: CupAdvanceOptions = {},
): CupRoundAdvanceResult {
  if (competition.type !== 'cup' || competition.rounds.length === 0) {
    return { ready: false, finished: false }
  }
  if (competition.championId) {
    return { ready: true, finished: true, championId: competition.championId }
  }

  const latestRound = competition.rounds[competition.rounds.length - 1]!
  const matchById = new Map(existingMatches.map((m) => [m.id, m]))
  const editionMatches = competition.rounds.flatMap(({ matchIds }) =>
    matchIds.flatMap((id) => matchById.get(id) ?? []),
  )
  const roundMatches = editionMatches.filter(({ id }) => latestRound.matchIds.includes(id))

  if (roundMatches.length === 0 || roundMatches.some((m) => m.status !== 'simulated' || !m.result)) {
    return { ready: false, finished: false }
  }

  const updatedMatches: Match[] = []
  const roundWinners: string[] = []
  for (const match of decidingMatches(roundMatches)) {
    const firstLeg = matchById.get(match.firstLegId ?? '')
    const decided = withShootout(match, firstLeg)
    if (decided !== match) updatedMatches.push(decided)
    const winnerId = tieWinnerId(decided, firstLeg)
    if (winnerId) roundWinners.push(winnerId)
  }

  const nextRoundNumber = latestRound.number + 1
  const { entryPhases } = competition
  const playedClubIds = new Set(editionMatches.flatMap((m) => [m.homeClubId, m.awayClubId]))
  // Without entry phases, who has not played yet had a bye in the first round
  const entering = competition.clubIds.filter((id) =>
    entryPhases ? entryPhases[id] === nextRoundNumber : !playedClubIds.has(id),
  )
  const advancing = [...entering, ...roundWinners]

  if (advancing.length === 1) {
    const championId = advancing[0]
    return {
      ready: true,
      finished: true,
      ...(championId ? { championId } : {}),
      updatedMatches,
    }
  }

  const isTwoLegged = advancing.length > 2 && advancing.length <= TWO_LEGGED_CLUBS
  const [firstDate, secondLegDate] =
    phaseDates(competition, nextRoundNumber, editionMatches, earliestDate) ??
    (isTwoLegged ? [nextDate, new Date(nextDate.getTime() + WEEK_MS)] : [nextDate])
  const phase = competition.rules.cupPhases?.[nextRoundNumber - 1]
  const draw = generateCupDraw(advancing, firstDate!, seed, nextRoundNumber, competition.id, {
    ...(secondLegDate ? { secondLegDate } : {}),
    ...(phase?.regional
      ? { region: { stateOf, avoidSameState: phase.avoidSameState ?? false } }
      : {}),
  })

  return {
    ready: true,
    finished: false,
    round: draw.round,
    newMatches: draw.matches,
    updatedMatches,
  }
}

/**
 * Cups drawn before home and away ties existed: when no match of the current phase was played yet,
 * it gets its second legs. Returns null when there is nothing to change.
 */
export function addMissingSecondLegs(
  cup: Competition,
  matches: Match[],
): { cup: Competition; matches: Match[] } | null {
  const round = cup.rounds.at(-1)
  if (cup.type !== 'cup' || cup.championId || cup.rules.cupPhases || !round || round.number < 2) {
    return null
  }
  const ties = matches.filter(({ id }) => round.matchIds.includes(id))
  const isTwoLegged = ties.length > 1 && ties.length * 2 <= TWO_LEGGED_CLUBS
  if (!isTwoLegged || ties.some((match) => match.leg || match.status !== 'scheduled')) return null

  const legs = ties.flatMap((match) => [
    { ...match, leg: 1 as const },
    secondLegOf(match, new Date(Date.parse(match.date) + WEEK_MS)),
  ])
  const rounds = [
    ...cup.rounds.slice(0, -1),
    { ...round, matchIds: legs.map(({ id }) => id) },
  ]
  return { cup: { ...cup, rounds }, matches: legs }
}
