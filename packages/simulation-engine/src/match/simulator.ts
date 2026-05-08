import type {
  MatchEvent,
  MatchStats,
  MatchResult,
  MatchTactics,
  Player,
  PositionCode
} from '@eleven/shared-types'
import { SeededRandom } from '../utils/rng'
import { getTacticalModifiers } from './tactics'
import { calculateEffectiveStrength } from './strength'
import { processSubstitutions, type TeamSubState } from './substitutions'
import { simulateMinute, type TeamMatchState } from './events'

export interface TeamMatchInput {
  clubId: string
  tactics: MatchTactics
  players: Player[]
}

export interface SimulationResult {
  result: MatchResult
  events: MatchEvent[]
  stats: MatchStats
  tactics: {
    home: MatchTactics
    away: MatchTactics
  }
}

/**
 * Simulates a football match minute-by-minute.
 *
 * @param home The home team's match input (tactics and players)
 * @param away The away team's match input (tactics and players)
 * @param seed The random seed for determinism
 * @returns SimulationResult containing result, events, compiled stats, and final tactics
 */
export function simulateMatch(
  home: TeamMatchInput,
  away: TeamMatchInput,
  seed: number
): SimulationResult {
  const rng = new SeededRandom(seed)

  // 1. Setup tactics and modifiers
  const homeModifiers = getTacticalModifiers(home.tactics.style, home.tactics.instructions, home.tactics.formation)
  const awayModifiers = getTacticalModifiers(away.tactics.style, away.tactics.instructions, away.tactics.formation)

  // 2. Setup players maps (Deep clone to allow safe modification of fitness during simulation)
  const homePlayersMap = new Map<string, Player>(
    home.players.map(p => [p.id, JSON.parse(JSON.stringify(p)) as Player])
  )
  const awayPlayersMap = new Map<string, Player>(
    away.players.map(p => [p.id, JSON.parse(JSON.stringify(p)) as Player])
  )

  // Deep clone tactics to safely track substitutions and lineup changes
  const homeTactics = JSON.parse(JSON.stringify(home.tactics)) as MatchTactics
  const awayTactics = JSON.parse(JSON.stringify(away.tactics)) as MatchTactics

  // 3. Initialize match state
  const events: MatchEvent[] = []
  const stats: MatchStats = {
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
    awayxG: 0
  }
  let homeGoals = 0
  let awayGoals = 0

  const homeInjured = new Set<string>()
  const awayInjured = new Set<string>()
  const homeRedCarded = new Set<string>()
  const awayRedCarded = new Set<string>()

  const homeSubState: TeamSubState = {
    lineup: homeTactics.lineup,
    bench: homeTactics.substitutes,
    subsMade: 0,
    maxSubs: 5
  }

  const awaySubState: TeamSubState = {
    lineup: awayTactics.lineup,
    bench: awayTactics.substitutes,
    subsMade: 0,
    maxSubs: 5
  }

  let homePossessionTotal = 0
  let awayPossessionTotal = 0

  // 4. Simulate 90 minutes
  for (let minute = 1; minute <= 90; minute++) {
    // Helper to get active players on the pitch
    const getActivePlayers = (subState: TeamSubState, map: Map<string, Player>, redCarded: Set<string>) => {
      return subState.lineup
        .map(entry => map.get(entry.playerId)!)
        .filter(p => p !== undefined && !redCarded.has(p.id))
    }

    const homeActive = getActivePlayers(homeSubState, homePlayersMap, homeRedCarded)
    const awayActive = getActivePlayers(awaySubState, awayPlayersMap, awayRedCarded)

    // Calculate strengths for this minute
    const getTeamStrength = (active: Player[], subState: TeamSubState, modifiers: typeof homeModifiers) => {
      let att = 0, def = 0, pos = 0
      for (const player of active) {
        // Decrease fitness slightly over time based on fatigue rate
        player.fitness = Math.max(0, player.fitness - (modifiers.fatigueRate * 0.1))

        const posEntry = subState.lineup.find(l => l.playerId === player.id)
        const position = (posEntry ? posEntry.position : 'CM') as PositionCode
        const str = calculateEffectiveStrength(player, position, modifiers)
        att += str.attack
        def += str.defense
        pos += str.possession
      }
      return { attack: att, defense: def, possession: pos, overall: att + def + pos }
    }

    const homeStrength = getTeamStrength(homeActive, homeSubState, homeModifiers)
    const awayStrength = getTeamStrength(awayActive, awaySubState, awayModifiers)

    // Calculate possession slice for this minute
    const totalPos = homeStrength.possession + awayStrength.possession || 1
    homePossessionTotal += (homeStrength.possession / totalPos)
    awayPossessionTotal += (awayStrength.possession / totalPos)

    const homeMatchState: TeamMatchState = {
      clubId: home.clubId,
      strength: homeStrength,
      modifiers: homeModifiers,
      activePlayers: homeActive
    }

    const awayMatchState: TeamMatchState = {
      clubId: away.clubId,
      strength: awayStrength,
      modifiers: awayModifiers,
      activePlayers: awayActive
    }

    // Simulate the minute's events and stats
    const minResult = simulateMinute(minute, homeMatchState, awayMatchState, rng)

    // Accumulate generated events
    events.push(...minResult.events)

    // Accumulate stats
    const su = minResult.statsUpdate
    stats.homeShots += su.homeShots
    stats.awayShots += su.awayShots
    stats.homeShotsOnTarget += su.homeShotsOnTarget
    stats.awayShotsOnTarget += su.awayShotsOnTarget
    stats.homeFouls += su.homeFouls
    stats.awayFouls += su.awayFouls
    stats.homeYellowCards += su.homeYellowCards
    stats.awayYellowCards += su.awayYellowCards
    stats.homeRedCards += su.homeRedCards
    stats.awayRedCards += su.awayRedCards
    stats.homexG += su.homexG
    stats.awayxG += su.awayxG
    homeGoals += su.homeGoals
    awayGoals += su.awayGoals

    // Process resulting injuries and red cards
    for (const event of minResult.events) {
      if (event.type === 'red_card' && event.playerId) {
        if (event.clubId === home.clubId) homeRedCarded.add(event.playerId)
        if (event.clubId === away.clubId) awayRedCarded.add(event.playerId)
      }
      if (event.type === 'injury' && event.playerId) {
        if (event.clubId === home.clubId) homeInjured.add(event.playerId)
        if (event.clubId === away.clubId) awayInjured.add(event.playerId)
      }
    }

    // Process substitutions (replacing injured/fatigued players)
    const homeSubEvents = processSubstitutions(minute, home.clubId, homeSubState, homePlayersMap, homeInjured)
    const awaySubEvents = processSubstitutions(minute, away.clubId, awaySubState, awayPlayersMap, awayInjured)
    events.push(...homeSubEvents)
    events.push(...awaySubEvents)
  }

  // 5. Finalize stats calculations
  stats.homePossession = Math.round((homePossessionTotal / 90) * 100)
  stats.awayPossession = 100 - stats.homePossession

  // Round xG to 2 decimal places
  stats.homexG = Math.round(stats.homexG * 100) / 100
  stats.awayxG = Math.round(stats.awayxG * 100) / 100

  return {
    result: {
      homeGoals,
      awayGoals
    },
    events,
    stats,
    tactics: {
      home: homeTactics,
      away: awayTactics
    }
  }
}
