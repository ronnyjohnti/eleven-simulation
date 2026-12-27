import { describe, expect, it } from 'vitest'
import type { Player, PositionCode } from '@eleven/shared-types'
import { buildTactics, simulateMatch } from '../src'

const POSITIONS: PositionCode[] = [
  'GK', 'GK', 'LB', 'LB', 'CB', 'CB', 'CB', 'CB', 'RB', 'RB', 'CDM', 'CDM', 'CM', 'CM', 'CM',
  'LW', 'LW', 'RW', 'RW', 'ST', 'ST',
]

function squad(clubId: string, level: number): Player[] {
  return POSITIONS.map((code, index) => ({
    id: `${clubId}-${index}`,
    name: `${clubId} ${index}`,
    age: 25,
    gender: 'male',
    nationality: 'BRA',
    dominantFoot: 'right',
    positions: [{ code, familiarity: 100 }],
    attributes: {
      finishing: level,
      passing: level,
      defending: level,
      speed: level,
      physical: level,
      technique: level,
      reflexes: level,
    },
    hidden: { consistency: 50, injuryProneness: 50, professionalism: 50, potential: 80 },
    morale: 80,
    fitness: 95,
    contractUntil: '2030-12-31',
    salary: 1000,
    value: 1000,
    clubId,
    history: [],
  })) as unknown as Player[]
}

function play(homeLevel: number, awayLevel: number, matches = 400) {
  const home = squad('home', homeLevel)
  const away = squad('away', awayLevel)
  const totals = { goals: 0, shots: 0, homeWins: 0, goalless: 0, goalkeeperGoals: 0, attackGoals: 0 }
  for (let seed = 1; seed <= matches; seed++) {
    const input = (clubId: string, players: Player[]) => ({
      clubId,
      players,
      tactics: buildTactics(players),
    })
    const { result, stats, events } = simulateMatch(input('home', home), input('away', away), seed)
    const goals = result.homeGoals + result.awayGoals
    totals.goals += goals
    totals.shots += stats.homeShots + stats.awayShots
    totals.homeWins += Number(result.homeGoals > result.awayGoals)
    totals.goalless += Number(goals === 0)
    for (const event of events) {
      if (event.type !== 'goal') continue
      const position = POSITIONS[Number(event.playerId?.split('-')[1])]
      totals.goalkeeperGoals += Number(position === 'GK')
      totals.attackGoals += Number(['LW', 'RW', 'ST'].includes(position ?? ''))
    }
  }
  return { ...totals, matches }
}

describe('match calibration', () => {
  it('keeps goals and shots close to real football between balanced teams', () => {
    const { goals, shots, goalless, matches } = play(75, 75)
    expect(goals / matches).toBeGreaterThan(2.3)
    expect(goals / matches).toBeLessThan(3.2)
    expect(shots / matches).toBeGreaterThan(21)
    expect(shots / matches).toBeLessThan(31)
    expect(goalless / matches).toBeLessThan(0.12)
  })

  it('makes attackers the main scorers and never the goalkeeper', () => {
    const { goals, goalkeeperGoals, attackGoals } = play(75, 75)
    expect(goalkeeperGoals).toBe(0)
    expect(attackGoals / goals).toBeGreaterThan(0.5)
  })

  it('lets the clearly stronger team win most matches without always winning', () => {
    const { homeWins, matches } = play(85, 65)
    expect(homeWins / matches).toBeGreaterThan(0.5)
    expect(homeWins / matches).toBeLessThan(0.9)
  })
})
