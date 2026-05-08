import { describe, it, expect } from 'vitest'
import { simulateMatch, type TeamMatchInput } from '../src/match/simulator'
import type { Player, PositionCode } from '@eleven/shared-types'

function createMockPlayer(id: string, clubId: string, position: PositionCode, fitness = 100): Player {
  return {
    id,
    name: `Player ${id}`,
    age: 25,
    gender: 'male',
    nationality: 'BR',
    dominantFoot: 'right',
    positions: [{ code: position, familiarity: 100 }],
    attributes: {
      finishing: 10,
      passing: 10,
      defending: 10,
      speed: 10,
      physical: 10,
      technique: 10,
      reflexes: 10
    },
    hidden: {
      consistency: 10,
      bigGamePerformance: 10,
      potential: 15
    },
    morale: 100,
    fitness,
    contractUntil: '2025-01-01',
    salary: 1000,
    value: 1000000,
    clubId,
    history: []
  }
}

function createMockTeam(clubId: string, lowFitness = false): TeamMatchInput {
  const positions: PositionCode[] = [
    'GK', 'CB', 'CB', 'LB', 'RB', 'CM', 'CM', 'LM', 'RM', 'CF', 'ST'
  ]

  const lineup = positions.map((pos, index) => {
    const id = `${clubId}-start-${index}`
    return { playerId: id, position: pos }
  })

  const substitutes = ['sub1', 'sub2', 'sub3', 'sub4', 'sub5'].map(sub => `${clubId}-${sub}`)

  const players: Player[] = [
    ...lineup.map(l => createMockPlayer(l.playerId, clubId, l.position as PositionCode, lowFitness ? 40 : 100)),
    ...substitutes.map(id => createMockPlayer(id, clubId, 'CM', 100))
  ]

  return {
    clubId,
    tactics: {
      formation: '4-4-2',
      style: 'balanced',
      instructions: [],
      lineup,
      substitutes
    },
    players
  }
}

describe('simulator', () => {
  it('should simulate a match and return valid results, stats, and events', () => {
    const home = createMockTeam('home')
    const away = createMockTeam('away')
    const seed = 12345

    const simulation = simulateMatch(home, away, seed)

    // Result checks
    expect(simulation.result).toBeDefined()
    expect(typeof simulation.result.homeGoals).toBe('number')
    expect(typeof simulation.result.awayGoals).toBe('number')

    // Stats checks
    expect(simulation.stats).toBeDefined()
    expect(simulation.stats.homePossession + simulation.stats.awayPossession).toBe(100)
    expect(simulation.stats.homeShots).toBeGreaterThanOrEqual(0)
    expect(simulation.stats.awayShots).toBeGreaterThanOrEqual(0)

    // Events check
    expect(Array.isArray(simulation.events)).toBe(true)

    // Tactics check
    expect(simulation.tactics).toBeDefined()
    expect(simulation.tactics.home.formation).toBe('4-4-2')
    expect(simulation.tactics.away.formation).toBe('4-4-2')
  })

  it('should be deterministic when given the same seed', () => {
    const home1 = createMockTeam('teamA')
    const away1 = createMockTeam('teamB')
    const sim1 = simulateMatch(home1, away1, 999)

    const home2 = createMockTeam('teamA')
    const away2 = createMockTeam('teamB')
    const sim2 = simulateMatch(home2, away2, 999)

    expect(sim1.result).toEqual(sim2.result)
    expect(sim1.stats).toEqual(sim2.stats)
    expect(sim1.events).toEqual(sim2.events)
  })

  it('should yield different results with different seeds', () => {
    const home1 = createMockTeam('teamA')
    const away1 = createMockTeam('teamB')
    const sim1 = simulateMatch(home1, away1, 111)

    const home2 = createMockTeam('teamA')
    const away2 = createMockTeam('teamB')
    const sim2 = simulateMatch(home2, away2, 222)

    // While theoretically possible they are exactly the same, it's highly unlikely over 90 mins
    const isSameResult = sim1.result.homeGoals === sim2.result.homeGoals && sim1.result.awayGoals === sim2.result.awayGoals
    const isSameStats = sim1.stats.homeShots === sim2.stats.homeShots && sim1.stats.awayShots === sim2.stats.awayShots

    expect(isSameResult && isSameStats).toBe(false)
  })

  it('should process substitutions when players have low fitness', () => {
    const home = createMockTeam('home', true) // low fitness
    const away = createMockTeam('away')
    const seed = 42

    const simulation = simulateMatch(home, away, seed)

    const subEvents = simulation.events.filter(e => e.type === 'substitution')

    // We expect the home team to make substitutions due to low fitness starting condition
    const homeSubs = subEvents.filter(e => e.clubId === 'home')
    expect(homeSubs.length).toBeGreaterThan(0)

    // Check if tactics lineup was updated
    const finalHomeLineupIds = simulation.tactics.home.lineup.map(l => l.playerId)
    const initialHomeLineupIds = home.tactics.lineup.map(l => l.playerId)
    expect(finalHomeLineupIds).not.toEqual(initialHomeLineupIds)
  })
})
