import { describe, expect, it } from 'vitest'
import type { Club, Player, PositionCode, Venue } from '@eleven/shared-types'
import { buildTactics, createLiveMatch, pitchLevel, simulateMatch } from '../src'
import { renewSquad } from '../src/season/squadRenewal'
import { valueOfFuture } from '../src/youth/focus'

const POSITIONS: PositionCode[] = [
  'GK', 'LB', 'CB', 'CB', 'RB', 'CDM', 'CM', 'CM', 'LW', 'RW', 'ST', 'GK', 'CB', 'CM', 'ST',
]
const squad = (clubId: string, level: number) =>
  POSITIONS.map((code, index) => ({
    id: `${clubId}-${index}`,
    name: `${clubId} ${index}`,
    age: 25,
    nationality: 'BRA',
    positions: [{ code, familiarity: 100 }],
    attributes: {
      finishing: level, passing: level, defending: level, speed: level, physical: level,
      technique: level, reflexes: level,
    },
    hidden: { consistency: 50, bigGamePerformance: 50, potential: 80 },
    morale: 80,
    fitness: 95,
    clubId,
    history: [],
  })) as unknown as Player[]

function play(pitchQuality: Venue['pitchQuality'], matches = 500) {
  const home = squad('home', 78)
  const away = squad('away', 70)
  const totals = { goals: 0, points: 0, passes: 0, completed: 0, fitness: 0, injuries: 0 }
  for (let seed = 1; seed <= matches; seed++) {
    const input = (clubId: string, players: Player[]) => ({
      clubId,
      players,
      tactics: buildTactics(players),
    })
    const { result, stats, events, playerPerformances } = simulateMatch(
      input('home', home), input('away', away), seed, false, undefined, pitchQuality,
    )
    totals.goals += result.homeGoals + result.awayGoals
    totals.points +=
      result.homeGoals > result.awayGoals ? 3 : result.homeGoals === result.awayGoals ? 1 : 0
    totals.passes += stats.homePasses ?? 0
    totals.completed += stats.homePassesCompleted ?? 0
    totals.injuries += events.filter(({ type }) => type === 'injury').length
    totals.fitness += playerPerformances.reduce((sum, { fitness }) => sum + (fitness ?? 0), 0)
  }
  return totals
}

describe('quality of the pitch', () => {
  it('reads words and numbers, and a missing one is good', () => {
    expect([undefined, 'poor', 20, 50, 70, 95].map((q) => pitchLevel(q as Venue['pitchQuality']))).toEqual(
      ['good', 'poor', 'poor', 'regular', 'good', 'excellent'],
    )
  })

  it('makes a bad one spoil passes, tire, injure and help the weaker team', () => {
    const good = play('good')
    const poor = play('poor')
    expect(play(undefined, 20)).toEqual(play('good', 20))
    expect(poor.completed / poor.passes).toBeLessThan(good.completed / good.passes - 0.04)
    expect(poor.fitness).toBeLessThan(good.fitness)
    expect(poor.injuries).toBeGreaterThan(good.injuries)
    expect(poor.points).toBeLessThan(good.points)
    expect(poor.goals / good.goals).toBeGreaterThan(0.85)
  }, 60_000)

  it('is the one of the home club in the match of the manager', () => {
    const club = (id: string, pitchQuality: Venue['pitchQuality']) =>
      ({ id, stadium: { name: id, capacity: 1, pitchQuality }, aiProfile: {} }) as unknown as Club
    const live = createLiveMatch(
      { id: 'm', homeClubId: 'home', awayClubId: 'away', competitionId: 'l', round: 1, date: '2026-05-01', status: 'scheduled', seed: 1 },
      [...squad('home', 70), ...squad('away', 70)],
      'away',
      null,
      { clubs: [club('home', 'poor'), club('away', 'excellent')] },
    )
    expect(live.pitchQuality).toBe('poor')
  })
})

describe('bet on youth', () => {
  const club = (youthFocus: number) =>
    ({ id: 'c', countryCode: 'BRA', reputation: 70, youthAcademy: { level: 7 }, aiProfile: { youthFocus } }) as unknown as Club
  const newcomers = (focus: number) =>
    renewSquad(club(focus), [...squad('c', 60), ...squad('d', 60)], [], 'save', 2027).newcomers.length

  it('brings more or fewer youngsters from the academy', () => {
    expect([0, 50, 100].map(newcomers)).toEqual([1, 2, 4])
  })

  it('looks for promise or for who is ready in the market', () => {
    const young = (focus: number) => valueOfFuture(club(focus), 19, 4)
    const old = (focus: number) => valueOfFuture(club(focus), 31, 0)
    expect(young(50)).toBe(4)
    expect(old(50)).toBe(0)
    expect(young(90) - old(90)).toBeGreaterThan(young(50) - old(50))
    expect(young(10) - old(10)).toBeLessThan(young(50) - old(50))
  })
})
