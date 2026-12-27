import { beforeAll, describe, expect, it } from 'vitest'
import type { Player, PositionCode } from '@eleven/shared-types'
import { buildTactics, createMatchSession, simulateMatch } from '../src'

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
  const totals = { goals: 0, shots: 0, homeWins: 0, goalless: 0, goalkeeperGoals: 0, attackGoals: 0,
    awayWins: 0, fouls: 0, yellows: 0, reds: 0 }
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
    totals.awayWins += Number(result.awayGoals > result.homeGoals)
    totals.fouls += stats.homeFouls + stats.awayFouls
    totals.yellows += stats.homeYellowCards + stats.awayYellowCards
    totals.reds += stats.homeRedCards + stats.awayRedCards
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
  let balanced: ReturnType<typeof play>
  beforeAll(() => {
    balanced = play(75, 75, 600)
  }, 60_000)

  it('keeps goals and shots close to real football between balanced teams', () => {
    const { goals, shots, goalless, matches } = balanced
    expect(goals / matches).toBeGreaterThan(2.3)
    expect(goals / matches).toBeLessThan(3.2)
    expect(shots / matches).toBeGreaterThan(21)
    expect(shots / matches).toBeLessThan(31)
    expect(goalless / matches).toBeLessThan(0.12)
  })

  it('makes attackers the main scorers and never the goalkeeper', () => {
    const { goals, goalkeeperGoals, attackGoals } = balanced
    expect(goalkeeperGoals).toBe(0)
    expect(attackGoals / goals).toBeGreaterThan(0.5)
  })

  it('gives the home side an edge', () => {
    const { homeWins, awayWins, matches } = balanced
    expect(homeWins / matches).toBeGreaterThan(0.39)
    expect(homeWins / matches).toBeLessThan(0.52)
    expect(homeWins - awayWins).toBeGreaterThan(matches * 0.06)
  })

  it('keeps fouls and cards close to real football', () => {
    const { fouls, yellows, reds, matches } = balanced
    expect(fouls / matches).toBeGreaterThan(19)
    expect(fouls / matches).toBeLessThan(29)
    expect(yellows / matches).toBeGreaterThan(3)
    expect(yellows / matches).toBeLessThan(5.5)
    expect(reds / matches).toBeGreaterThan(0.08)
    expect(reds / matches).toBeLessThan(0.4)
  })

  it('makes quality decide between unequal teams, still leaving room for upsets', { timeout: 30_000 }, () => {
    // About the gap between a title contender and a mid-table side of the same league
    const contender = play(80, 74, 300)
    expect(contender.homeWins / contender.matches).toBeGreaterThan(0.55)
    expect(contender.homeWins / contender.matches).toBeLessThan(0.8)
    expect(contender.awayWins / contender.matches).toBeGreaterThan(0.05)

    // Even at home, the weaker side loses more than it wins
    const underdog = play(74, 80, 300)
    expect(underdog.awayWins).toBeGreaterThan(underdog.homeWins)

    // Teams from different worlds: the favourite can still slip, as in a cup
    expect(play(85, 65, 200).homeWins / 200).toBeGreaterThan(0.7)
  })
})

describe('sending off', () => {
  const input = (clubId: string) => {
    const players = squad(clubId, 75)
    return { clubId, players, tactics: buildTactics(players) }
  }

  it('shows a red card right after a second yellow and never books a sent-off player', { timeout: 30_000 }, () => {
    let secondYellows = 0
    for (let seed = 1; seed <= 100; seed++) {
      const { events, playerPerformances } = simulateMatch(input('home'), input('away'), seed)
      for (const { playerId, yellowCards, redCards } of playerPerformances) {
        expect(yellowCards).toBeLessThanOrEqual(2)
        expect(redCards).toBeLessThanOrEqual(1)
        if (yellowCards < 2) continue
        secondYellows++
        expect(redCards).toBe(1)
        const cards = events.filter((e) => e.playerId === playerId && e.type.endsWith('_card'))
        expect(cards.map((e) => e.type)).toEqual(['yellow_card', 'yellow_card', 'red_card'])
        expect(cards[2]!.minute).toBe(cards[1]!.minute)
      }
    }
    expect(secondYellows).toBeGreaterThan(0)
  })

  it('leaves the team one player short, with no replacement for the sent-off player', { timeout: 30_000 }, () => {
    for (let seed = 1; seed <= 100; seed++) {
      const session = createMatchSession(input('home'), input('away'), seed)
      while (!session.finished) {
        const red = session.advanceMinute().find((event) => event.type === 'red_card')
        if (!red || session.finished) continue
        const side = red.clubId === 'home' ? 'home' : 'away'
        const incoming = session.tactics[side].substitutes[0]
        const id = typeof incoming === 'string' ? incoming : incoming!.id
        expect(() => session.substitute(red.clubId, red.playerId!, id)).toThrow('sent-off')
        while (!session.finished) session.advanceMinute()
        expect(
          session.events.some(
            (e) => e.type === 'substitution' && e.relatedPlayerId === red.playerId && e.minute > red.minute,
          ),
        ).toBe(false)
        return
      }
    }
    throw new Error('No red card found')
  })
})
