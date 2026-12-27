import { describe, expect, it } from 'vitest'
import type { Club, Player } from '@eleven/shared-types'
import { upgradeTrainingCenter } from '../src/finance/clubManagement'
import { calculateAbility } from '../src/match/strength'
import { applyTrainingFatigue, type TrainingSession } from '../src/training'
import {
  developPlayer,
  forecastDevelopment,
  getTrainingCenterLevel,
} from '../src/training/development'
import { withIndividualPotential } from '../src/training/potential'

function createPlayer(overrides: Partial<Player> = {}): Player {
  return {
    id: 'player-1',
    name: 'Test Player',
    age: 18,
    gender: 'male',
    nationality: 'BR',
    dominantFoot: 'right',
    positions: [{ code: 'CM', familiarity: 100 }],
    attributes: {
      finishing: 50,
      passing: 50,
      defending: 50,
      speed: 50,
      physical: 50,
      technique: 50,
      reflexes: 50,
    },
    hidden: { consistency: 10, bigGamePerformance: 10, potential: 70 },
    morale: 70,
    fitness: 91,
    contractUntil: '2027-01-01',
    salary: 1000,
    value: 1000000,
    clubId: 'club-1',
    history: [],
    ...overrides,
  }
}

const club = {
  id: 'club-1',
  reputation: 75,
  finances: { balance: 5_000_000, expenses: [] as unknown[] },
} as Club

const withPotential = (potential: number) => ({
  hidden: { consistency: 10, bigGamePerformance: 10, potential },
})
const matches = (rating: number | null) => ({
  recentMatches: Array<number | null>(10).fill(rating),
})
const perYear = (overrides: Partial<Player>, at = club) =>
  forecastDevelopment(createPlayer(overrides), at).perYear

/** Ability gained in a season; `saveId` changes the luck. */
function gainInSeason(
  overrides: Partial<Player>,
  saveId = 'save',
  sessions?: TrainingSession[],
): number {
  const start = createPlayer(overrides)
  let player = start
  for (let week = 1; week <= 52; week++) {
    const date = new Date(Date.UTC(2026, 0, week * 7)).toISOString()
    player = developPlayer(player, { saveId, date, club, ...(sessions ? { sessions } : {}) })
  }
  return calculateAbility(player) - calculateAbility(start)
}

describe('training fatigue', () => {
  it('gains a little from good coaches and tires less with a fitness coach', () => {
    const player = createPlayer()
    const coaching = { outfieldGrowth: 1.06, keeperGrowth: 1.5 }
    const { perYear: alone } = forecastDevelopment(player, club)
    expect(forecastDevelopment(player, club, coaching).perYear).toBeCloseTo(alone * 1.06)
    const veteran = createPlayer({ age: 34 })
    expect(forecastDevelopment(veteran, club, coaching)).toEqual(forecastDevelopment(veteran, club))

    const hard: TrainingSession[] = [{ focus: 'physical', intensity: 100 }]
    const rest: TrainingSession[] = [{ focus: 'rest', intensity: 20 }]
    const fitness = (sessions: TrainingSession[], factor: number) =>
      applyTrainingFatigue([player], sessions, factor)[0]!.fitness
    expect(fitness(hard, 0.75)).toBeCloseTo(player.fitness - 3)
    expect(fitness(rest, 0.75)).toBe(fitness(rest, 1))
  })

  it('depends on the session and its intensity', () => {
    const after = (focus: TrainingSession['focus'], intensity: number) =>
      applyTrainingFatigue([createPlayer({ fitness: 60 })], [{ focus, intensity }])[0]!.fitness
    expect(after('physical', 80)).toBeCloseTo(56.8)
    expect(after('technical', 80)).toBeCloseTo(58.4)
    expect(after('rest', 80)).toBeCloseTo(68)
    expect(() => after('technical', 101)).toThrow('between 0 and 100')
  })
})

describe('player development', () => {
  it('weighs the potential far more than everything else together', () => {
    const best = { ...club, reputation: 98, trainingCenter: { level: 20 } }
    const worst = { ...club, reputation: 50, trainingCenter: { level: 1 } }
    const surroundings =
      perYear(matches(7), best) / perYear({ ...matches(null), fitness: 70 }, worst)
    const potential = perYear(withPotential(80)) / perYear(withPotential(53))
    expect(surroundings).toBeGreaterThan(1.5)
    expect(potential).toBeGreaterThan(2.5 * surroundings)
    expect(perYear({ ...withPotential(50), ...matches(7) }, best)).toBe(0)
  })

  it('counts club, training center and matches, which matter most to the young', () => {
    expect(perYear({}, { ...club, reputation: 95 })).toBeGreaterThan(perYear({}))
    expect(perYear({}, { ...club, trainingCenter: { level: 15 } })).toBeGreaterThan(perYear({}))
    const playingEffect = (age: number) =>
      perYear({ age, ...matches(6.05) }) / perYear({ age, ...matches(null) })
    expect(playingEffect(18)).toBeGreaterThan(playingEffect(26))
    expect(playingEffect(26)).toBeGreaterThan(1)
  })

  it('slows down with age, and later turns into decline', () => {
    const [teen, adult, mature, veteran, old] = [18, 24, 27, 33, 36].map((age) => perYear({ age }))
    expect(teen).toBeGreaterThan(adult!)
    expect(adult).toBeGreaterThan(mature!)
    expect(mature).toBeGreaterThan(0)
    expect(veteran).toBeLessThan(0)
    expect(old).toBeLessThan(veteran!)
  })

  it('lets only a rested veteran in excellent form improve, until 35', () => {
    const inForm = matches(6.6)
    expect(forecastDevelopment(createPlayer({ age: 32, ...inForm }), club).reason).toBe('lateGrowth')
    expect(perYear({ age: 35, ...inForm })).toBeGreaterThan(0)
    expect(perYear({ age: 35, ...inForm })).toBeLessThan(perYear({ age: 30, ...inForm }))
    expect(perYear({ age: 36, ...inForm })).toBeLessThan(0)
    expect(perYear({ age: 32, ...matches(6.1) })).toBeLessThan(0)
    expect(perYear({ age: 32, ...inForm, fitness: 80 })).toBeLessThan(0)
  })

  it('sets back the young in terrible form, and not who is on the bench', () => {
    expect(forecastDevelopment(createPlayer(matches(5.4)), club).reason).toBe('setback')
    expect(gainInSeason(matches(5.4))).toBeLessThan(0)
    expect(perYear(matches(null))).toBeGreaterThan(0)
    expect(perYear({ age: 28, ...matches(5.4) })).toBeGreaterThan(0)
  })

  it('has luck, which repeats in the same career and never passes the potential', () => {
    const gains = Array.from({ length: 20 }, (_, index) => gainInSeason({}, `save-${index}`))
    expect(gainInSeason({}, 'save-3')).toBe(gains[3])
    expect(Math.max(...gains)).toBeGreaterThan(1.3 * Math.min(...gains))
    expect(Math.min(...gains)).toBeGreaterThan(0)
    expect(Math.max(...gainsAt(withPotential(52)))).toBeLessThanOrEqual(2)
  })

  it('grows the attributes of the chosen focus more, and trains goalkeepers in goal', () => {
    const [technical, physical] = (['technical', 'physical'] as const).map((focus) =>
      developPlayer(createPlayer(), {
        saveId: 'save',
        date: '2026-01-10',
        club,
        sessions: [{ focus, intensity: 100 }],
      }),
    )
    expect(technical!.attributes.passing).toBeGreaterThan(physical!.attributes.passing)
    expect(physical!.attributes.speed).toBeGreaterThan(technical!.attributes.speed)
    expect(technical!.attributes.reflexes).toBe(50)

    const keeper = createPlayer({ positions: [{ code: 'GK', familiarity: 100 }] })
    const trained = developPlayer(keeper, { saveId: 'save', date: '2026-01-10', club })
    expect(trained.attributes.reflexes).toBeGreaterThan(50)
    expect(trained.attributes.finishing).toBe(50)
  })
})

function gainsAt(overrides: Partial<Player>): number[] {
  return Array.from({ length: 5 }, (_, index) => gainInSeason(overrides, `save-${index}`))
}

describe('individual potential', () => {
  const squad = (age: number) =>
    Array.from({ length: 200 }, (_, index) =>
      withIndividualPotential(createPlayer({ id: `fm_${index}`, age, ...withPotential(94) })),
    ).map((player) => player.hidden.potential)

  it('replaces the potential of the club by one that differs between teammates', () => {
    const teens = squad(17)
    expect(new Set(teens).size).toBeGreaterThan(15)
    expect(Math.min(...teens)).toBeGreaterThanOrEqual(50)
    // Few have the talent of a star, and veterans are close to their best
    expect(teens.filter((potential) => potential >= 80).length).toBeLessThan(20)
    expect(Math.max(...teens)).toBeGreaterThan(75)
    expect(Math.max(...squad(31))).toBeLessThan(56)
  })

  it('is given once, and never to who already had his own', () => {
    const player = withIndividualPotential(createPlayer({ id: 'fm_7', ...withPotential(94) }))
    expect(withIndividualPotential(player)).toBe(player)
    const youth = createPlayer({ id: 'youth_club_1_0' })
    expect(withIndividualPotential(youth)).toBe(youth)
  })
})

describe('training center', () => {
  it('starts at the size of the club and improves for money', () => {
    expect(getTrainingCenterLevel(club)).toBe(8)
    const upgraded = upgradeTrainingCenter(club, '2026-01-10')
    expect(getTrainingCenterLevel(upgraded)).toBe(9)
    expect(upgraded.finances.balance).toBe(5_000_000 - 9 * 300_000)
    expect(upgraded.finances.expenses).toHaveLength(1)
    const broke = { ...club, finances: { ...club.finances, balance: 0 } }
    expect(() => upgradeTrainingCenter(broke, '2026-01-10')).toThrow()
  })
})
