import type { MatchEvent, Player } from '@eleven/shared-types'
import type { EffectiveStrength, TeamShape } from './strength'
import { bestPosition, type TacticalModifiers } from './tactics'
import type { SeededRandom } from '../utils/rng'

export interface TeamMatchState {
  clubId: string
  strength: EffectiveStrength
  modifiers: TacticalModifiers
  activePlayers: Player[]
  /** Strength each active player adds to the team, by player id. */
  contributions: Map<string, EffectiveStrength>
  /** Average share of their ability that the active players deliver, from fitness and morale. */
  condition: number
  shape: TeamShape
  /** Players who already have a yellow card in this match. */
  bookedPlayerIds: Set<string>
}

export interface MinuteStatsUpdate {
  homeShots: number
  awayShots: number
  homeShotsOnTarget: number
  awayShotsOnTarget: number
  homeFouls: number
  awayFouls: number
  homeYellowCards: number
  awayYellowCards: number
  homeRedCards: number
  awayRedCards: number
  homexG: number
  awayxG: number
  homeGoals: number
  awayGoals: number
}

export interface MinuteResult {
  events: MatchEvent[]
  statsUpdate: MinuteStatsUpdate
}

function getRandomPlayer(players: Player[], rng: SeededRandom): Player | undefined {
  if (players.length === 0) return undefined
  return players[rng.nextInt(0, players.length - 1)]
}

/** Picks a player with probability proportional to their weight. */
function getWeightedPlayer(
  players: Player[],
  weightOf: (player: Player) => number,
  rng: SeededRandom,
): Player | undefined {
  const total = players.reduce((sum, player) => sum + weightOf(player), 0)
  if (total <= 0) return getRandomPlayer(players, rng)
  let remaining = rng.next() * total
  for (const player of players) {
    remaining -= weightOf(player)
    if (remaining < 0) return player
  }
  return players.at(-1)
}

// Calibrated on real leagues for about 2.7 goals and 25 shots per match between balanced
// teams. `match-calibration.test.ts` guards these numbers.
const BASE_SHOT_CHANCE = 0.165
/**
 * How much the difference in quality between the teams decides a match. Real squads are close in
 * attributes, so with a plain ratio the league tables were little more than luck: calibrated for
 * points as spread out as in real leagues.
 */
const QUALITY_WEIGHT = 5
/** Huge gaps stop adding up: no more than about this much, as a natural logarithm. */
const MAX_QUALITY_EFFECT = 0.45
/** Attack over defense, in the team strength scale, of teams of the same level. */
const EVEN_QUALITY = 0.72
const MAX_SHOT_CHANCE = 0.4
const MIN_SHOT_XG = 0.03
const SHOT_XG_RANGE = 0.15
const SHOT_ON_TARGET_CHANCE = 0.35
const ASSIST_CHANCE = 0.65
/** Shots created at home, and conceded away, relative to a neutral pitch. */
const HOME_ADVANTAGE = 1.13

// About 24 fouls, 4 yellow cards and 0.2 red cards per match
const FOUL_CHANCE = 0.135
const YELLOW_CARD_CHANCE = 0.18
const STRAIGHT_RED_CHANCE = 0.004
/** Booked players hold back, so a second yellow is rarer than the first. */
const BOOKED_CAUTION = 0.4
const GOALKEEPER_FOUL_WEIGHT = 0.05

/** One minute of a team defending: the cards shown if it commits a foul, or null. */
function simulateFoul(
  minute: number,
  team: TeamMatchState,
  rng: SeededRandom,
): MatchEvent[] | null {
  if (rng.next() >= FOUL_CHANCE * team.modifiers.pressingIntensity) return null

  const offender = getWeightedPlayer(
    team.activePlayers,
    (player) => {
      const strength = team.contributions.get(player.id)
      const involvement = (strength?.defense ?? 0) + (strength?.possession ?? 0)
      return bestPosition(player) === 'GK' ? involvement * GOALKEEPER_FOUL_WEIGHT : involvement
    },
    rng,
  )
  if (!offender) return []

  const card = (type: 'yellow_card' | 'red_card', description: string): MatchEvent => ({
    minute,
    type,
    playerId: offender.id,
    clubId: team.clubId,
    description,
  })
  if (rng.next() < STRAIGHT_RED_CHANCE) {
    return [card('red_card', `${offender.name} is sent off with a straight red card!`)]
  }
  const isBooked = team.bookedPlayerIds.has(offender.id)
  if (rng.next() >= YELLOW_CARD_CHANCE * (isBooked ? BOOKED_CAUTION : 1)) return []

  const yellow = card('yellow_card', `${offender.name} receives a yellow card for a bad foul.`)
  return isBooked
    ? [yellow, card('red_card', `${offender.name} is sent off after a second yellow card!`)]
    : [yellow]
}

/** The strengths include tactics, shape and condition, which keep their own plain effect. */
function getAdvantage(team: TeamMatchState, opponent: TeamMatchState): number {
  const ratio = team.strength.attack / (opponent.strength.defense || 1)
  const circumstances =
    (team.modifiers.attackBonus * team.condition * team.shape.attack) /
    (opponent.modifiers.defenseBonus * opponent.condition * opponent.shape.defense)
  const gap = Math.log(ratio / circumstances / EVEN_QUALITY)
  const effect = MAX_QUALITY_EFFECT * Math.tanh((QUALITY_WEIGHT * gap) / MAX_QUALITY_EFFECT)
  return EVEN_QUALITY * Math.exp(effect) * circumstances
}

/** One minute of a team attacking: at most one shot, whose chance of a goal equals its xG. */
function simulateAttack(
  minute: number,
  team: TeamMatchState,
  opponent: TeamMatchState,
  side: 'home' | 'away',
  rng: SeededRandom,
): { xG: number; onTarget: boolean; goal?: MatchEvent } | null {
  const advantage = getAdvantage(team, opponent)
  const venue = side === 'home' ? HOME_ADVANTAGE : 1 / HOME_ADVANTAGE
  const shotChance = Math.min(MAX_SHOT_CHANCE, BASE_SHOT_CHANCE * advantage * venue)
  if (rng.next() >= shotChance) return null

  const xG = MIN_SHOT_XG + rng.next() * SHOT_XG_RANGE
  if (rng.next() >= SHOT_ON_TARGET_CHANCE) return { xG, onTarget: false }
  if (rng.next() >= xG / SHOT_ON_TARGET_CHANCE) return { xG, onTarget: true }

  const scorer = getWeightedPlayer(
    team.activePlayers,
    (player) => team.contributions.get(player.id)?.attack ?? 0,
    rng,
  )
  const assister =
    rng.next() < ASSIST_CHANCE
      ? getWeightedPlayer(
          team.activePlayers.filter((player) => player.id !== scorer?.id),
          (player) => team.contributions.get(player.id)?.possession ?? 0,
          rng,
        )
      : undefined
  const scored = `Goal! ${scorer?.name || 'A player'} scores for the ${side} team`
  return {
    xG,
    onTarget: true,
    goal: {
      minute,
      type: 'goal',
      playerId: scorer?.id,
      relatedPlayerId: assister?.id,
      clubId: team.clubId,
      description: assister ? `${scored} (Assist: ${assister.name}).` : `${scored}.`,
    },
  }
}

/**
 * Simulates a single minute of a match, generating events (goals, cards, injuries)
 * and updating match statistics based on team strengths and tactics.
 */
export function simulateMinute(
  minute: number,
  home: TeamMatchState,
  away: TeamMatchState,
  rng: SeededRandom
): MinuteResult {
  const stats: MinuteStatsUpdate = {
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
    homeGoals: 0,
    awayGoals: 0,
  }

  const events: MatchEvent[] = []

  // 1. Attacks, Chances, and Goals
  const homeAttack = simulateAttack(minute, home, away, 'home', rng)
  if (homeAttack) {
    stats.homeShots++
    stats.homexG += homeAttack.xG
    if (homeAttack.onTarget) stats.homeShotsOnTarget++
    if (homeAttack.goal) {
      stats.homeGoals++
      events.push(homeAttack.goal)
    }
  }

  const awayAttack = simulateAttack(minute, away, home, 'away', rng)
  if (awayAttack) {
    stats.awayShots++
    stats.awayxG += awayAttack.xG
    if (awayAttack.onTarget) stats.awayShotsOnTarget++
    if (awayAttack.goal) {
      stats.awayGoals++
      events.push(awayAttack.goal)
    }
  }

  // 2. Fouls and Cards
  const homeFoul = simulateFoul(minute, home, rng)
  if (homeFoul) {
    stats.homeFouls++
    stats.homeYellowCards += homeFoul.filter((event) => event.type === 'yellow_card').length
    stats.homeRedCards += homeFoul.filter((event) => event.type === 'red_card').length
    events.push(...homeFoul)
  }

  const awayFoul = simulateFoul(minute, away, rng)
  if (awayFoul) {
    stats.awayFouls++
    stats.awayYellowCards += awayFoul.filter((event) => event.type === 'yellow_card').length
    stats.awayRedCards += awayFoul.filter((event) => event.type === 'red_card').length
    events.push(...awayFoul)
  }

  // 3. Injuries
  const injuryChance = 0.001 // Base chance ~0.1% per minute per team
  if (rng.next() < injuryChance * home.modifiers.fatigueRate) {
    const injured = getRandomPlayer(home.activePlayers, rng)
    events.push({
      minute,
      type: 'injury',
      playerId: injured?.id,
      clubId: home.clubId,
      description: `${injured?.name || 'A player'} goes down injured and might need treatment.`,
    })
  }

  if (rng.next() < injuryChance * away.modifiers.fatigueRate) {
    const injured = getRandomPlayer(away.activePlayers, rng)
    events.push({
      minute,
      type: 'injury',
      playerId: injured?.id,
      clubId: away.clubId,
      description: `${injured?.name || 'A player'} goes down injured and might need treatment.`,
    })
  }

  // 4. Tactic Highlights
  if (rng.next() < 0.005 * home.modifiers.counterAttackProbability) {
    events.push({
      minute,
      type: 'tactic_highlight',
      clubId: home.clubId,
      description: `The home team launches a dangerous counter-attack!`,
    })
  }

  if (rng.next() < 0.005 * away.modifiers.counterAttackProbability) {
    events.push({
      minute,
      type: 'tactic_highlight',
      clubId: away.clubId,
      description: `The away team launches a dangerous counter-attack!`,
    })
  }

  return {
    events,
    statsUpdate: stats,
  }
}
