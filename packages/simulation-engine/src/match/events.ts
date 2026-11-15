import type { MatchEvent, Player } from '@eleven/shared-types'
import type { EffectiveStrength } from './strength'
import type { TacticalModifiers } from './tactics'
import type { SeededRandom } from '../utils/rng'

export interface TeamMatchState {
  clubId: string
  strength: EffectiveStrength
  modifiers: TacticalModifiers
  activePlayers: Player[]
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
  const homeAttAdvantage = home.strength.attack / (away.strength.defense || 1)
  const awayAttAdvantage = away.strength.attack / (home.strength.defense || 1)

  // Base chance per minute for a shot is ~3% scaled by advantage and tactical bonuses
  const homeShotChance = 0.03 * homeAttAdvantage * home.modifiers.attackBonus
  const awayShotChance = 0.03 * awayAttAdvantage * away.modifiers.attackBonus

  // Home attack
  if (rng.next() < homeShotChance) {
    stats.homeShots++
    const xG = rng.next() * 0.2 + 0.05 // Random xG between 0.05 and 0.25
    stats.homexG += xG

    if (rng.next() < 0.4) {
      // 40% chance of a shot being on target
      stats.homeShotsOnTarget++

      // Goal probability correlates with xG
      if (rng.next() < xG * 2.5) {
        stats.homeGoals++
        const scorer = getRandomPlayer(home.activePlayers, rng)
        const candidates = home.activePlayers.filter((p) => p.id !== scorer?.id)
        const assister = candidates.length > 0 && rng.next() < 0.65 ? getRandomPlayer(candidates, rng) : undefined
        events.push({
          minute,
          type: 'goal',
          playerId: scorer?.id,
          relatedPlayerId: assister?.id,
          clubId: home.clubId,
          description: assister
            ? `Goal! ${scorer?.name || 'A player'} scores for the home team (Assist: ${assister.name}).`
            : `Goal! ${scorer?.name || 'A player'} scores for the home team.`,
        })
      }
    }
  }

  // Away attack
  if (rng.next() < awayShotChance) {
    stats.awayShots++
    const xG = rng.next() * 0.2 + 0.05
    stats.awayxG += xG

    if (rng.next() < 0.4) {
      stats.awayShotsOnTarget++

      if (rng.next() < xG * 2.5) {
        stats.awayGoals++
        const scorer = getRandomPlayer(away.activePlayers, rng)
        const candidates = away.activePlayers.filter((p) => p.id !== scorer?.id)
        const assister = candidates.length > 0 && rng.next() < 0.65 ? getRandomPlayer(candidates, rng) : undefined
        events.push({
          minute,
          type: 'goal',
          playerId: scorer?.id,
          relatedPlayerId: assister?.id,
          clubId: away.clubId,
          description: assister
            ? `Goal! ${scorer?.name || 'A player'} scores for the away team (Assist: ${assister.name}).`
            : `Goal! ${scorer?.name || 'A player'} scores for the away team.`,
        })
      }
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
