import { describe, expect, it } from 'vitest'
import type { Club, Competition, Match, Player, PositionCode, TacticalSetup } from '@eleven/shared-types'
import {
  boardOf,
  createLiveMatch,
  createMatchReport,
  createMatchSession,
  createTeamMatchInput,
  foreignerRule,
  isBigMatch,
  isForeigner,
  simulateMatch,
  withBoardOpinion,
  withDetails,
} from '../src'
import { dayForm } from '../src/match/strength'
import { FORMATION_POSITIONS } from '../src/match/tactics'

const SQUAD: PositionCode[] = [
  'GK', 'GK', 'LB', 'CB', 'CB', 'CB', 'RB', 'LWB', 'RWB', 'CDM', 'CM', 'CM', 'CM', 'CAM', 'LM', 'RM',
  'LW', 'RW', 'ST', 'ST',
]

const squad = (clubId: string, change: (index: number) => Partial<Player> = () => ({})): Player[] =>
  SQUAD.map((code, index) => ({
    id: `${clubId}-${index}`,
    name: `${clubId} ${index}`,
    age: 25,
    nationality: 'BR',
    positions: [{ code, familiarity: 100 }],
    attributes: {
      finishing: 70, passing: 70, defending: 70, speed: 70, physical: 70, technique: 70, reflexes: 70,
    },
    hidden: { consistency: 60, bigGamePerformance: 60, potential: 80 },
    morale: 80,
    fitness: 95,
    contractUntil: '2030-12-31',
    salary: 1,
    value: 1,
    clubId,
    history: [],
    ...change(index),
  })) as unknown as Player[]

const setup = (change: Partial<TacticalSetup> = {}): TacticalSetup => ({
  formation: '4-3-3', style: 'balanced', instructions: [], lineup: [], substitutes: [], ...change,
})
const team = (clubId: string, tactics = setup(), players = squad(clubId)) =>
  createTeamMatchInput(clubId, players, 'league', tactics)

function average(home: TacticalSetup, matches = 250) {
  const total = { possession: 0, shots: 0, passes: 0, corners: 0, tackles: 0, accuracy: 0, xGPerShot: 0 }
  for (let seed = 1; seed <= matches; seed++) {
    const { stats } = simulateMatch(team('home', home), team('away'), seed)
    total.possession += stats.homePossession / matches
    total.shots += stats.homeShots / matches
    total.passes += stats.homePasses! / matches
    total.corners += (stats.homeCorners! + stats.awayCorners!) / matches
    total.tackles += stats.homeTackles! / matches
    total.accuracy += stats.homePassesCompleted! / stats.homePasses! / matches
    total.xGPerShot += stats.homexG / Math.max(1, stats.homeShots) / matches
  }
  return total
}

describe('what happens on the pitch', { timeout: 60_000 }, () => {
  const normal = average(setup())

  it('counts corners, tackles and passes close to real football', () => {
    expect(normal.corners).toBeGreaterThan(7)
    expect(normal.corners).toBeLessThan(13)
    expect(normal.tackles).toBeGreaterThan(13)
    expect(normal.tackles).toBeLessThan(22)
    expect(normal.passes).toBeGreaterThan(380)
    expect(normal.passes).toBeLessThan(540)
    expect(normal.accuracy).toBeGreaterThan(0.7)
    expect(normal.accuracy).toBeLessThan(0.93)
  })

  it('gives more ball and safer passes to who plays for possession', () => {
    const keeping = average(setup({ instructions: ['possession'] }))
    expect(keeping.possession).toBeGreaterThan(normal.possession + 3)
    expect(keeping.passes).toBeGreaterThan(normal.passes)
    expect(keeping.accuracy).toBeGreaterThan(normal.accuracy)
  })

  it('wins more balls by pressing, and better chances by counter-attacking', () => {
    expect(average(setup({ instructions: ['high_press'] })).tackles).toBeGreaterThan(normal.tackles)
    const counter = average(setup({ instructions: ['counter_attack'] }))
    expect(counter.possession).toBeLessThan(normal.possession)
    expect(counter.xGPerShot).toBeGreaterThan(normal.xGPerShot)
  })

  it('keeps the new stats in the report and leaves them out of an older one', () => {
    const played = simulateMatch(team('home'), team('away'), 5)
    const match = {
      id: 'm', competitionId: 'league', homeClubId: 'home', awayClubId: 'away', status: 'simulated',
      ...played,
    } as unknown as Match
    const report = createMatchReport(match)!
    expect(withDetails(match, report).stats.homeCorners).toBe(played.stats.homeCorners)
    const older = withDetails(match, { ...report, stats: report.stats.slice(0, 14) }).stats
    expect(older.homeShots).toBe(played.stats.homeShots)
    expect(older.homeCorners).toBeUndefined()
  })
})

describe('change of formation during the match', () => {
  it('moves the players to the positions of the new formation that suit them', () => {
    const session = createMatchSession(team('home'), team('away'), 9)
    session.advanceMinute()
    const before = session.tactics.home.lineup.map((entry) => entry.playerId).sort()
    session.updateTactics('home', { formation: '3-5-2' })
    const { lineup, formation } = session.tactics.home
    expect(formation).toBe('3-5-2')
    expect(lineup.map(({ position }) => position)).toEqual(FORMATION_POSITIONS['3-5-2'])
    expect(lineup.map((entry) => entry.playerId).sort()).toEqual(before)
    const positionOf = (index: number) => lineup.find(({ playerId }) => playerId === `home-${index}`)?.position
    expect(['home-0', 'home-1']).toContain(lineup[0]!.playerId)
    expect(positionOf(3)).toBe('CB')
    // The match goes on, also from a saved point
    const restored = createMatchSession(team('home'), team('away'), 9, session.snapshot())
    expect(restored.tactics.home.lineup.map(({ position }) => position)).toEqual(
      FORMATION_POSITIONS['3-5-2'],
    )
    while (!restored.finished) restored.advanceMinute()
    expect(restored.finalResult).toBeDefined()
  })
})

describe('the day of a player', () => {
  const days = (hidden: Partial<Player['hidden']>, isBigMatch = false) => {
    const player = { ...squad('x')[5]!, hidden: { ...squad('x')[5]!.hidden, ...hidden } }
    return Array.from({ length: 400 }, (_, seed) => dayForm(player, seed, isBigMatch))
  }
  const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length
  const spread = (values: number[]) => Math.max(...values) - Math.min(...values)

  it('changes less for who is consistent', () => {
    expect(spread(days({ consistency: 90 }))).toBeLessThan(spread(days({ consistency: 30 })) / 3)
    expect(mean(days({ consistency: 30 }))).toBeCloseTo(1, 1)
  })

  it('makes some grow and others disappear only in the big matches', () => {
    expect(mean(days({ bigGamePerformance: 95 }, true))).toBeGreaterThan(1.02)
    expect(mean(days({ bigGamePerformance: 25 }, true))).toBeLessThan(0.98)
    expect(days({ bigGamePerformance: 95 })).toEqual(days({ bigGamePerformance: 25 }))
  })

  it('knows which matches are big', () => {
    const match = (round: number) => ({ round, homeClubId: 'a', awayClubId: 'b' }) as Match
    const cup = { type: 'cup', rounds: [], rules: { cupPhases: [{}, {}, {}, {}] } } as unknown as Competition
    expect(isBigMatch(match(2), cup)).toBe(false)
    expect(isBigMatch(match(3), cup)).toBe(true)
    const clubIds = ['a', 'c', 'd', 'e', 'b', 'f', 'g', 'h', 'i', 'j', 'k', 'l']
    const league = {
      type: 'league', clubIds, rounds: [], rules: {},
      standings: clubIds.map((clubId) => ({ clubId, played: 12 })),
    } as unknown as Competition
    expect(isBigMatch(match(13), league)).toBe(false)
    expect(isBigMatch({ ...match(13), awayClubId: 'c' }, league)).toBe(true)
    expect(isBigMatch(match(20), league)).toBe(true)
  })
})

describe('limit of foreigners', () => {
  const rule = { limit: 3, countryCode: 'BRA' }
  const foreign = squad('home', (index) => (index % 2 ? { nationality: 'ARG' } : {}))
  const taken = (tactics: TacticalSetup) =>
    [...tactics.lineup.map(({ playerId }) => playerId!), ...tactics.substitutes.map((item) => (typeof item === 'string' ? item : item.id))]
      .map((id) => foreign.find((player) => player.id === id)!)

  it('reads the same country written in different ways', () => {
    expect(isForeigner({ nationality: 'BR' }, 'BRA')).toBe(false)
    expect(isForeigner({ nationality: 'ARG' }, 'BRA')).toBe(true)
    expect(isForeigner({ nationality: '' }, 'BRA')).toBe(false)
  })

  it('takes no more than the limit, and none out without one', () => {
    const { tactics } = createTeamMatchInput('home', foreign, 'league', setup(), rule)
    expect(tactics.lineup).toHaveLength(11)
    expect(taken(tactics).filter(({ nationality }) => nationality === 'ARG').length).toBeLessThanOrEqual(3)
    const free = createTeamMatchInput('home', foreign, 'league', setup()).tactics
    expect(taken(free).filter(({ nationality }) => nationality === 'ARG').length).toBeGreaterThan(3)
  })

  it('keeps first the foreigners the manager chose to start', () => {
    const lineup = [1, 2, 3, 4, 5, 6, 10, 12, 14, 16, 18].map((index) => ({
      playerId: `home-${index}`, position: SQUAD[index]!,
    }))
    const { tactics } = createTeamMatchInput('home', foreign, 'league', setup({ lineup }), rule)
    expect(tactics.lineup.map(({ playerId }) => playerId)).toEqual(lineup.map(({ playerId }) => playerId))
  })

  it('still puts eleven on the pitch when there are not enough locals', () => {
    const all = squad('home', () => ({ nationality: 'ARG' }))
    expect(createTeamMatchInput('home', all, 'league', setup(), rule).tactics.lineup).toHaveLength(11)
  })

  it('comes from the rules of the competition of the match', () => {
    const competition = { type: 'league', clubIds: [], rules: { foreignPlayerLimit: 3 } } as unknown as Competition
    expect(foreignerRule(competition, 'BRA')).toEqual(rule)
    expect(foreignerRule({ rules: { foreignPlayerLimit: null } } as Competition, 'BRA')).toBeUndefined()
    const clubs = ['home', 'away'].map((id) => ({
      id, countryCode: 'BRA', reputation: 60, aiProfile: { tacticalPreference: 'balanced' },
    })) as Club[]
    const match = { id: 'm', competitionId: 'league', homeClubId: 'home', awayClubId: 'away', round: 1, seed: 1 } as Match
    const live = createLiveMatch(match, [...foreign, ...squad('away')], 'home', setup(), { clubs, competition })
    expect(taken(live.tactics!.home).filter(({ nationality }) => nationality === 'ARG').length).toBeLessThanOrEqual(3)
  })
})

describe('opinion of the board', () => {
  it('moves with what the manager says, within its limits', () => {
    const status = withBoardOpinion({}, 'club', 2)
    expect(boardOf(status, 'club').confidence).toBe(boardOf({}, 'club').confidence + 2)
    expect(boardOf(withBoardOpinion(status, 'club', -500), 'club').confidence).toBe(0)
  })
})
