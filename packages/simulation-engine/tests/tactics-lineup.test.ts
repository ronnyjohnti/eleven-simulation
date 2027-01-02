import { describe, expect, it } from 'vitest'
import type { Club, Player, PositionCode } from '@eleven/shared-types'
import {
  buildTactics,
  createTeamMatchInput,
  projectTacticsImpact,
  replaceUnavailablePlayers,
  sustainableWeeklyWages,
} from '../src'

function player(id: string, position: PositionCode, level = 70, fitness = 100): Player {
  return {
    id,
    name: id,
    age: 25,
    gender: 'male',
    nationality: 'BRA',
    dominantFoot: 'right',
    positions: [{ code: position, familiarity: 100 }],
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
    fitness,
    contractUntil: '2030-12-31',
    salary: 1000,
    value: 1000,
    clubId: 'club',
    history: [],
  } as unknown as Player
}

const SQUAD_POSITIONS: PositionCode[] = [
  'GK', 'GK', 'LB', 'RB', 'CB', 'CB', 'CB', 'CB', 'LWB', 'RWB', 'CDM', 'CM', 'CM', 'CM',
  'LM', 'RM', 'LW', 'RW', 'ST', 'ST',
]
// Centre-backs are the best players, so picking by rating alone would field all of them
const squad = SQUAD_POSITIONS.map((position, index) =>
  player(`p${index}`, position, position === 'CB' ? 90 : 60 + index),
)

describe('bench of a saved lineup', () => {
  const saved = { ...buildTactics(squad, '4-3-3'), substitutes: [] }

  it('is filled with a backup goalkeeper first', () => {
    const { substitutes, lineup } = replaceUnavailablePlayers(saved, squad)
    expect(substitutes).toHaveLength(7)
    expect((substitutes[0] as Player).positions[0]!.code).toBe('GK')
    const starters = new Set(lineup.map((entry) => entry.playerId))
    expect(substitutes.some((item) => starters.has((item as Player).id))).toBe(false)
  })
})

describe('automatic lineup', () => {
  it.each(['4-3-3', '4-4-2', '3-5-2', '5-4-1'])('fields natural players in a %s', (formation) => {
    const { lineup, formation: used } = buildTactics(squad, formation)
    expect(used).toBe(formation)
    expect(lineup).toHaveLength(11)
    expect(new Set(lineup.map((entry) => entry.playerId)).size).toBe(11)
    for (const entry of lineup) expect(entry.player?.positions[0]?.code).toBe(entry.position)
  })

  it('still fields eleven when the squad lacks positions', () => {
    const { lineup } = buildTactics(squad.filter((p) => p.positions[0]?.code !== 'ST').slice(0, 12))
    expect(lineup).toHaveLength(11)
  })

  it('keeps the chosen formation and style when no lineup was saved', () => {
    const { tactics } = createTeamMatchInput('club', squad, 'br-serie-a', {
      formation: '3-5-2',
      style: 'offensive',
      instructions: ['high_press'],
      lineup: [],
      substitutes: [],
    })
    expect(tactics).toMatchObject({
      formation: '3-5-2',
      style: 'offensive',
      instructions: ['high_press'],
    })
    expect(tactics.lineup).toHaveLength(11)
  })
})

describe('substitution impact', () => {
  const tactics = buildTactics(squad, '4-4-2')
  const striker = tactics.lineup.find((entry) => entry.position === 'ST')!.playerId!

  const replaceStriker = (playerId: string) => ({
    ...tactics,
    lineup: tactics.lineup.map((entry) =>
      entry.playerId === striker ? { ...entry, playerId } : entry,
    ),
  })
  const impact = (playerId: string, players: Player[]) =>
    projectTacticsImpact(tactics, replaceStriker(playerId), players)

  it('rises with a better attacker and falls with a defender out of position', () => {
    expect(impact('star', [...squad, player('star', 'ST', 95)]).attack).toBeGreaterThan(0)
    expect(impact('cb', [...squad, player('cb', 'CB', 70)]).attack).toBeLessThan(0)
  })

  it('takes current fitness into account', () => {
    const tired = squad.map((p) => (p.id === striker ? { ...p, fitness: 30 } : p))
    const fresh = player('fresh', 'ST', 70)
    expect(impact('fresh', [...tired, fresh]).attack).toBeGreaterThan(
      impact('fresh', [...squad, fresh]).attack,
    )
  })

  it('counts the style and the instructions', () => {
    expect(projectTacticsImpact(tactics, tactics, squad)).toEqual({
      attack: 0,
      defense: 0,
      possession: 0,
    })
    expect(
      projectTacticsImpact(tactics, { ...tactics, style: 'offensive' }, squad).attack,
    ).toBeGreaterThan(0)
  })
})

it('derives the sustainable wage bill from income', () => {
  const club = {
    reputation: 50,
    stadium: { capacity: 1000 },
    finances: {
      balance: 0,
      operatingRevenue: 5000,
      sponsors: [{ value: 52_000, contractUntil: '2030-01-01' }],
      debts: [],
    },
  } as unknown as Club
  // 5000 fixed + 1000 sponsorship + half a home match (1000 * 0.6 * 20 / 2)
  expect(sustainableWeeklyWages(club, 0.5, '2026-01-01')).toBe(12_000)
})
