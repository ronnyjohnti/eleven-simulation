import { describe, it, expect } from 'vitest'
import { createMatchSession, simulateMatch, type TeamMatchInput } from '../src/match/simulator'
import type { Player, PositionCode } from '@eleven/shared-types'

function createMockPlayer(
  id: string,
  clubId: string,
  position: PositionCode,
  fitness = 100,
): Player {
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
      reflexes: 10,
    },
    hidden: {
      consistency: 10,
      bigGamePerformance: 10,
      potential: 15,
    },
    morale: 100,
    fitness,
    contractUntil: '2025-01-01',
    salary: 1000,
    value: 1000000,
    clubId,
    history: [],
  }
}

function createMockTeam(clubId: string, lowFitness = false): TeamMatchInput {
  const positions: PositionCode[] = [
    'GK',
    'CB',
    'CB',
    'LB',
    'RB',
    'CM',
    'CM',
    'LM',
    'RM',
    'CF',
    'ST',
  ]

  const lineup = positions.map((pos, index) => {
    const id = `${clubId}-start-${index}`
    return { playerId: id, position: pos }
  })

  const substitutes = ['sub1', 'sub2', 'sub3', 'sub4', 'sub5'].map((sub) => `${clubId}-${sub}`)

  const players: Player[] = [
    ...lineup.map((l) =>
      createMockPlayer(l.playerId, clubId, l.position as PositionCode, lowFitness ? 40 : 100),
    ),
    ...substitutes.map((id) => createMockPlayer(id, clubId, 'CM', 100)),
  ]

  return {
    clubId,
    tactics: {
      formation: '4-4-2',
      style: 'balanced',
      instructions: [],
      lineup,
      substitutes,
    },
    players,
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
    const isSameResult =
      sim1.result.homeGoals === sim2.result.homeGoals &&
      sim1.result.awayGoals === sim2.result.awayGoals
    const isSameStats =
      sim1.stats.homeShots === sim2.stats.homeShots && sim1.stats.awayShots === sim2.stats.awayShots

    expect(isSameResult && isSameStats).toBe(false)
  })

  it('should process substitutions when players have low fitness', () => {
    const home = createMockTeam('home', true) // low fitness
    const away = createMockTeam('away')
    const seed = 42

    const simulation = simulateMatch(home, away, seed)

    const subEvents = simulation.events.filter((e) => e.type === 'substitution')

    // We expect the home team to make substitutions due to low fitness starting condition
    const homeSubs = subEvents.filter((e) => e.clubId === 'home')
    expect(homeSubs.length).toBeGreaterThan(0)

    // Check if tactics lineup was updated
    const finalHomeLineupIds = simulation.tactics.home.lineup.map((l) => l.playerId)
    const initialHomeLineupIds = home.tactics.lineup.map((l) => l.playerId)
    expect(finalHomeLineupIds).not.toEqual(initialHomeLineupIds)
  })

  it('should advance exactly 90 minutes and expose the same final result as simulateMatch', () => {
    const home = createMockTeam('home')
    const away = createMockTeam('away')
    const session = createMatchSession(home, away, 101)

    for (let minute = 1; minute <= 90; minute++) {
      expect(session.minute).toBe(minute - 1)
      session.advanceMinute()
      expect(session.minute).toBe(minute)
    }

    expect(session.finished).toBe(true)
    expect(session.finalResult).toEqual(simulateMatch(home, away, 101))
    expect(session.events).toEqual(session.finalResult?.events)
    expect(() => session.advanceMinute()).toThrow('already finished')
  })

  it('should restore a saved session without changing its remaining simulation', () => {
    const home = createMockTeam('home')
    const away = createMockTeam('away')
    const session = createMatchSession(home, away, 2026)
    for (let minute = 0; minute < 23; minute++) session.advanceMinute()
    session.updateTactics('home', { style: 'defensive' })
    // An early injury may already have used the first substitute
    session.substitute('home', 'home-start-5', session.tactics.home.substitutes[0] as string)

    const restored = createMatchSession(home, away, 2026, session.snapshot())
    while (!session.finished) session.advanceMinute()
    while (!restored.finished) restored.advanceMinute()

    expect(restored.finalResult).toEqual(session.finalResult)
  })

  it('should accept manual substitutions when the bench lists whole players', () => {
    const home = createMockTeam('home')
    const away = createMockTeam('away')
    const playerById = new Map(home.players.map((player) => [player.id, player]))
    home.tactics.lineup = home.tactics.lineup.map((entry) => ({
      ...entry,
      player: playerById.get(entry.playerId!)!,
    }))
    home.tactics.substitutes = home.tactics.substitutes.map(
      (id) => playerById.get(id as string)!,
    )

    const session = createMatchSession(home, away, 7)
    session.advanceMinute()
    session.substitute('home', 'home-start-5', 'home-sub1')

    const { lineup, substitutes } = session.tactics.home
    const entered = lineup.find((entry) => entry.playerId === 'home-sub1')
    expect(entered?.player?.id).toBe('home-sub1')
    expect(lineup.some((entry) => entry.playerId === 'home-start-5')).toBe(false)
    expect(substitutes).toEqual(['home-sub2', 'home-sub3', 'home-sub4', 'home-sub5'])
  })

  it('should report playing time, fitness, goals, cards, and injuries', () => {
    const home = createMockTeam('home')
    const away = createMockTeam('away')
    const result = simulateMatch(home, away, 177)
    const performance = result.playerPerformances.find(
      (item) => item.playerId === home.tactics.lineup[0]?.playerId,
    )

    expect(performance?.minutesPlayed).toBeGreaterThan(0)
    expect(performance?.fitness).toBeLessThan(100)
    expect(result.playerPerformances).toHaveLength(home.players.length + away.players.length)
  })

  it('should apply home tactic changes and manual substitutions between minutes', () => {
    const home = createMockTeam('home')
    const away = createMockTeam('away')
    const changed = createMatchSession(home, away, 202)
    const unchanged = createMatchSession(createMockTeam('home'), createMockTeam('away'), 202)

    changed.advanceMinute()
    unchanged.advanceMinute()
    changed.updateTactics('home', {
      style: 'defensive',
      formation: '5-4-1',
      instructions: ['low_defensive_line'],
    })
    changed.updateTactics('away', { style: 'offensive' })
    expect(changed.tactics.home).toMatchObject({
      style: 'defensive',
      formation: '5-4-1',
      instructions: ['low_defensive_line'],
    })
    expect(changed.tactics.away.style).toBe('offensive')
    expect(() => changed.updateTactics('unknown', { style: 'balanced' })).toThrow('Unknown club')

    const outgoing = home.tactics.lineup[0]!
    const outgoingId = outgoing.playerId ?? outgoing.player?.id ?? ''
    const incomingSub = home.tactics.substitutes[0]!
    const incomingPlayerId = typeof incomingSub === 'string' ? incomingSub : incomingSub.id
    const substitution = changed.substitute('home', outgoingId, incomingPlayerId)
    expect(substitution).toMatchObject({
      minute: 2, // After the first minute, so during the second
      type: 'substitution',
      playerId: incomingPlayerId,
      clubId: 'home',
    })
    expect(changed.tactics.home.lineup[0]).toEqual({
      ...outgoing,
      playerId: incomingPlayerId,
    })
    expect(changed.tactics.home.substitutes).not.toContain(incomingPlayerId)
    expect(changed.events).toContainEqual(substitution)

    changed.advanceMinute()
    unchanged.advanceMinute()
    expect(changed.stats.homePossession).not.toBe(unchanged.stats.homePossession)
    expect(
      changed.events.some(
        (event) => event.type === 'substitution' && event.playerId === incomingPlayerId,
      ),
    ).toBe(true)
  })

  it('should reject manual substitutions that do not meet match constraints', () => {
    const session = createMatchSession(createMockTeam('home'), createMockTeam('away'), 303)
    expect(() => session.substitute('unknown', 'player', 'sub')).toThrow('Unknown club')
    expect(() => session.substitute('home', 'not-playing', 'home-sub1')).toThrow(
      'not in the lineup',
    )
    expect(() => session.substitute('home', 'home-start-0', 'not-on-bench')).toThrow(
      'not on the substitutes bench',
    )

    for (let i = 0; i < 5; i++) {
      session.substitute(`home`, `home-start-${i}`, `home-sub${i + 1}`)
    }
    expect(() => session.substitute('home', 'home-start-5', 'home-sub1')).toThrow(
      'Maximum substitutions',
    )
  })
})
