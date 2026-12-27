import type { MatchEvent, Player } from '@eleven/shared-types'
import type { EffectiveStrength } from './strength'
import type { TacticalModifiers } from './tactics'
import type { SeededRandom } from '../utils/rng'

export interface TeamMatchState {
  clubId: string
  strength: EffectiveStrength
  modifiers: TacticalModifiers
  activePlayers: Player[]
  /** Strength each active player adds to the team, by player id. */
  contributions: Map<string, EffectiveStrength>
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
const BASE_SHOT_CHANCE = 0.17
const MAX_SHOT_CHANCE = 0.4
const MIN_SHOT_XG = 0.03
const SHOT_XG_RANGE = 0.15
const SHOT_ON_TARGET_CHANCE = 0.35
const ASSIST_CHANCE = 0.65

/** One minute of a team attacking: at most one shot, whose chance of a goal equals its xG. */
function simulateAttack(
  minute: number,
  team: TeamMatchState,
  opponent: TeamMatchState,
  side: 'home' | 'away',
  rng: SeededRandom,
): { xG: number; onTarget: boolean; goal?: MatchEvent } | null {
  // The team strengths already include the tactical attack and defense bonuses
  const advantage = team.strength.attack / (opponent.strength.defense || 1)
  const shotChance = Math.min(MAX_SHOT_CHANCE, BASE_SHOT_CHANCE * advantage)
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
  const homeFoulChance = 0.02 * home.modifiers.pressingIntensity
  const awayFoulChance = 0.02 * away.modifiers.pressingIntensity

  if (rng.next() < homeFoulChance) {
    stats.homeFouls++
    const offender = getRandomPlayer(home.activePlayers, rng)

    if (rng.next() < 0.15) {
      stats.homeYellowCards++
      events.push({
        minute,
        type: 'yellow_card',
        playerId: offender?.id,
        clubId: home.clubId,
        description: `${offender?.name || 'A player'} receives a yellow card for a bad foul.`,
      })
    } else if (rng.next() < 0.005) {
      stats.homeRedCards++
      events.push({
        minute,
        type: 'red_card',
        playerId: offender?.id,
        clubId: home.clubId,
        description: `${offender?.name || 'A player'} is sent off with a straight red card!`,
      })
    }
  }

  if (rng.next() < awayFoulChance) {
    stats.awayFouls++
    const offender = getRandomPlayer(away.activePlayers, rng)

    if (rng.next() < 0.15) {
      stats.awayYellowCards++
      events.push({
        minute,
        type: 'yellow_card',
        playerId: offender?.id,
        clubId: away.clubId,
        description: `${offender?.name || 'A player'} receives a yellow card for a bad foul.`,
      })
    } else if (rng.next() < 0.005) {
      stats.awayRedCards++
      events.push({
        minute,
        type: 'red_card',
        playerId: offender?.id,
        clubId: away.clubId,
        description: `${offender?.name || 'A player'} is sent off with a straight red card!`,
      })
    }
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
