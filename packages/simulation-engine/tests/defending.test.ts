import { beforeAll, describe, expect, it } from 'vitest'
import type { DefensiveActions, Player, PlayerMatchPerformance, PositionCode } from '@eleven/shared-types'
import { buildTactics, createMatchSession, simulateMatch } from '../src'
import { defendingBonus, noActions } from '../src/match/defending'

const POSITIONS: PositionCode[] = [
  'GK', 'GK', 'LB', 'LB', 'CB', 'CB', 'CB', 'CB', 'RB', 'RB', 'CDM', 'CDM', 'CM', 'CM', 'CM',
  'LW', 'LW', 'RW', 'RW', 'ST', 'ST',
]

const squad = (clubId: string, level = 70): Player[] =>
  POSITIONS.map((code, index) => ({
    id: `${clubId}-${index}`,
    name: `${clubId} ${index}`,
    clubId,
    age: 25,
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
    hidden: { consistency: 60, bigGamePerformance: 60, potential: 80 },
    morale: 80,
    fitness: 95,
    history: [],
  })) as unknown as Player[]

const team = (clubId: string) => {
  const players = squad(clubId)
  return { clubId, players, tactics: buildTactics(players) }
}
const positionOf = (playerId: string) => POSITIONS[Number(playerId.split('-')[1])]!
const sumOf = (list: PlayerMatchPerformance[], key: keyof DefensiveActions) =>
  list.reduce((sum, { defending }) => sum + (defending?.[key] ?? 0), 0)

describe('defensive actions', () => {
  const byPosition = new Map<PositionCode, PlayerMatchPerformance[]>()
  const averageOf = (position: PositionCode, key: keyof DefensiveActions) =>
    sumOf(byPosition.get(position)!, key) / byPosition.get(position)!.length

  beforeAll(() => {
    for (let seed = 1; seed <= 300; seed++) {
      for (const item of simulateMatch(team('home'), team('away'), seed).playerPerformances) {
        if (item.minutesPlayed < 90) continue
        const position = positionOf(item.playerId)
        byPosition.set(position, [...(byPosition.get(position) ?? []), item])
      }
    }
  }, 60_000)

  it('gives to the players exactly what the team did', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const { stats, result, playerPerformances } = simulateMatch(team('home'), team('away'), seed)
      const home = playerPerformances.filter(({ isHome }) => isHome)
      expect(sumOf(home, 'tackles')).toBe(stats.homeTackles)
      expect(sumOf(home, 'saves')).toBe(stats.awayShotsOnTarget - result.awayGoals)
      expect(sumOf(playerPerformances, 'duels')).toBe(2 * sumOf(playerPerformances, 'duelsWon'))
    }
  })

  it('has the centre-backs clearing, the midfield winning balls and the keeper saving', () => {
    expect(averageOf('CB', 'clearances')).toBeGreaterThan(averageOf('CDM', 'clearances'))
    expect(averageOf('CDM', 'tackles')).toBeGreaterThan(2 * averageOf('ST', 'tackles'))
    expect(averageOf('CB', 'interceptions')).toBeGreaterThan(averageOf('LW', 'interceptions'))
    expect(averageOf('GK', 'saves')).toBeGreaterThan(2)
    expect(averageOf('CB', 'saves')).toBe(0)
  })

  it('keeps the average rating of every position alike', () => {
    for (const [position, items] of byPosition) {
      const average = items.reduce((sum, { rating }) => sum + rating!, 0) / items.length
      expect(average, position).toBeGreaterThan(5.85)
      expect(average, position).toBeLessThan(6.35)
    }
  })

  it('rewards who defends more than usual and charges who does less', () => {
    const [back] = squad('home').filter(({ positions }) => positions[0]!.code === 'CB')
    const great = { ...noActions(), tackles: 5, interceptions: 4, clearances: 7, blocks: 2, duels: 12, duelsWon: 10 }
    expect(defendingBonus(back!, great, 90, 50)).toBeGreaterThan(0.7)
    expect(defendingBonus(back!, noActions(), 90, 50)).toBeLessThan(-0.3)
    // Less is expected from who played little or had little to defend
    expect(defendingBonus(back!, noActions(), 10, 50)).toBeGreaterThan(-0.1)
    expect(defendingBonus(back!, noActions(), 90, 20)).toBeGreaterThan(-0.3)
  })

  it('goes on with the same numbers when a match is resumed', () => {
    const whole = createMatchSession(team('home'), team('away'), 7)
    const first = createMatchSession(team('home'), team('away'), 7)
    for (let minute = 0; minute < 40; minute++) first.advanceMinute()
    const snapshot = JSON.parse(JSON.stringify(first.snapshot()))
    const resumed = createMatchSession(team('home'), team('away'), 7, snapshot)
    while (!whole.finished) whole.advanceMinute()
    while (!resumed.finished) resumed.advanceMinute()
    expect(resumed.performances).toEqual(whole.performances)

    // Nobody is judged by half in a match that began in an older version
    delete snapshot.defending
    const older = createMatchSession(team('home'), team('away'), 7, snapshot)
    older.advanceMinute()
    expect(older.performances.every(({ defending }) => defending === undefined)).toBe(true)
  })
})
