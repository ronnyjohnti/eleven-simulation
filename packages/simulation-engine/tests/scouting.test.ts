import { describe, expect, it } from 'vitest'
import type { Club, Player } from '@eleven/shared-types'
import { calculateAbility } from '../src/match/strength'
import { estimatePotential, generateScoutReport } from '../src/scout/report'
import { suggestSignings } from '../src/scout/suggestions'
import { generateYouthIntake } from '../src/youth/academy'

const PLAYERS = Array.from({ length: 60 }, (_, seed) =>
  generateYouthIntake(`club-${seed % 6}`, 10, seed * 7919),
).flat()
const width = ([low, high]: [number, number]) => high - low
const total = (values: number[]) => values.reduce((sum, value) => sum + value, 0)

describe('scouting', () => {
  it('always holds the real ability and potential, in ranges that shrink with the skill', () => {
    const reports = (skill: number) =>
      PLAYERS.map((player, seed) =>
        generateScoutReport(player, { judgingAbility: skill, judgingPotential: skill }, seed),
      )
    for (const skill of [10, 50, 90]) {
      reports(skill).forEach((report, index) => {
        const player = PLAYERS[index]!
        const [low, high] = report.overallEstimate
        expect(calculateAbility(player)).toBeGreaterThanOrEqual(low - 1)
        expect(calculateAbility(player)).toBeLessThanOrEqual(high + 1)
        const [potentialLow, potentialHigh] = report.potentialEstimate!
        const potential = Math.max(player.hidden.potential, calculateAbility(player))
        expect(potential).toBeGreaterThanOrEqual(potentialLow - 1)
        expect(potential).toBeLessThanOrEqual(potentialHigh + 1)
      })
    }
    const ranges = (skill: number) => total(reports(skill).map((r) => width(r.overallEstimate)))
    expect(ranges(90)).toBeLessThan(ranges(50))
    expect(ranges(50)).toBeLessThan(ranges(10))
  })

  it('does not give away the ability of a player of another club through the potential', () => {
    const skills = { judgingAbility: 10, judgingPotential: 10 }
    const starts = PLAYERS.filter((player, seed) => {
      const { overallEstimate, potentialEstimate } = generateScoutReport(player, skills, seed)
      expect(potentialEstimate![0]).toBeGreaterThanOrEqual(overallEstimate[0])
      return potentialEstimate![0] === Math.round(calculateAbility(player))
    })
    expect(starts.length).toBeLessThan(PLAYERS.length / 4)
  })

  it('shows the same potential every time the same judge looks', () => {
    const player = PLAYERS[0]!
    expect(estimatePotential(player, 60)).toEqual(estimatePotential(player, 60))
  })

  it('suggests affordable players of other clubs, at most two for each position', () => {
    const clubs = Array.from({ length: 6 }, (_, index) => ({ id: `club-${index}`, reputation: 70 })) as Club[]
    const suggest = (players: Player[], budget: number) =>
      suggestSignings({
        club: clubs[0]!,
        clubs,
        players,
        budget,
        judgingAbility: 70,
        key: 'save',
        count: 8,
      })
    const budget = [...PLAYERS].sort((a, b) => a.value - b.value)[PLAYERS.length >> 1]!.value
    const suggestions = suggest(PLAYERS, budget)
    expect(suggestions.length).toBeGreaterThan(0)
    expect(suggest(PLAYERS, budget)).toEqual(suggestions)
    const perPosition = new Map<string, number>()
    for (const { player, position } of suggestions) {
      expect(player.clubId).not.toBe('club-0')
      expect(player.value).toBeLessThanOrEqual(budget)
      perPosition.set(position, (perPosition.get(position) ?? 0) + 1)
    }
    expect(Math.max(...perPosition.values())).toBeLessThanOrEqual(2)
    expect(suggest(PLAYERS.map((player) => ({ ...player, retired: true })), budget)).toEqual([])
  })
})
