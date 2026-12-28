import type { Club, Player, PlayerAttributes, PositionCode } from '@eleven/shared-types'
import { MAX_FACILITY_LEVEL } from '../constants'
import { getPlayerForm, ratingAboveUsual } from '../match/form'
import { calculateAbility, getMainPosition } from '../match/strength'
import { NO_STAFF_EFFECTS, type StaffEffects } from '../staff'
import { hashSeed } from '../transfer/dates'
import { SeededRandom } from '../utils/rng'
import type { TrainingFocus, TrainingSession } from './index'

const WEEKS_PER_YEAR = 52
const MIN_ATTRIBUTE = 1
const MAX_ATTRIBUTE = 99
/** Goalkeepers mature and decline later. */
const KEEPER_YEARS = 3

/**
 * Share of the distance to the potential covered in a year. The distance is what weighs most:
 * everything else only makes the player cover it faster or slower.
 */
const FASTEST_GROWTH = 0.3
const FAST_GROWTH_UNTIL = 21
const GROWTH_END = 29

/** Only a veteran in excellent form, who plays regularly without tiring, still improves. */
const LATE_GROWTH_END = 35
const LATE_GROWTH = 0.35
const LATE_GROWTH_MIN_RATING = 0.3
const LATE_GROWTH_MIN_FITNESS = 88

/** Ability lost in a year for each year past the start of the decline. */
const DECLINE_START = 30
const DECLINE_PER_YEAR_OF_AGE = 0.35

/** A long run of very bad matches sets a young player back. */
const SETBACK_MAX_AGE = 25
const SETBACK_MIN_RATING = -0.35
const SETBACK_PER_RATING_POINT = 5
const MAX_SETBACK = 3

const MIN_MATCHES_FOR_FORM = 10
const YOUNG_UNTIL = 23

type Attribute = keyof PlayerAttributes
const ATTRIBUTES: Attribute[] = [
  'finishing',
  'passing',
  'defending',
  'speed',
  'physical',
  'technique',
  'reflexes',
]

const FOCUS_ATTRIBUTES: Record<TrainingFocus, Attribute[]> = {
  physical: ['physical', 'speed'],
  technical: ['technique', 'passing', 'finishing', 'reflexes'],
  tactical: ['defending', 'passing', 'reflexes'],
  rest: [],
}
/** Share of the growth that comes whatever the focus is; the rest goes to the chosen attributes. */
const UNFOCUSED_SHARE = 0.6
/** What an ordinary week without a plan of the manager is worth. */
const ORDINARY_EFFORT = 0.9
const SHARED_WEEK_RATE = 0.6

/** The body goes before the technique. */
const AGING: Record<Attribute, number> = {
  speed: 1.6,
  physical: 1.3,
  reflexes: 1,
  finishing: 0.6,
  defending: 0.6,
  passing: 0.3,
  technique: 0.3,
}

export interface DevelopmentFactors {
  /** Points left until the player's potential. */
  room: number
  /** Share of the room covered in a year at this age. */
  age: number
  /** Multipliers around 1. */
  club: number
  facilities: number
  playing: number
  form: number
  fitness: number
}

export interface DevelopmentForecast {
  factors: DevelopmentFactors
  /** Points of ability gained or lost in a year if nothing changes, before luck. */
  perYear: number
  reason: 'growth' | 'lateGrowth' | 'setback' | 'decline' | 'stable'
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))

/** Clubs that never invested have the training center their size suggests. */
export function getTrainingCenterLevel(club: Pick<Club, 'reputation' | 'trainingCenter'>): number {
  return (
    club.trainingCenter?.level ??
    clamp(Math.round(club.reputation / 10), 1, MAX_FACILITY_LEVEL)
  )
}

/** Each level is worth 1.5% of the growth. */
export function trainingCenterFactor(level: number): number {
  return 1 + (level - 10) * 0.015
}

function developmentFactors(player: Player, club: Club | undefined): DevelopmentFactors {
  const age = developmentAge(player)
  const form = getPlayerForm(player)
  const confidence = form.matches / MIN_MATCHES_FOR_FORM
  const playedShare = form.matches > 0 ? form.played / form.matches : 0
  const playingWeight = age <= YOUNG_UNTIL ? 0.3 : 0.12
  const growthYears = clamp((GROWTH_END - age) / (GROWTH_END - FAST_GROWTH_UNTIL), 0, 1)
  return {
    room: Math.max(0, player.hidden.potential - calculateAbility(player)),
    age: FASTEST_GROWTH * growthYears,
    club: club ? 1 + (club.reputation - 75) * 0.004 : 0.8,
    facilities: club ? trainingCenterFactor(getTrainingCenterLevel(club)) : 0.8,
    playing: 1 + confidence * playingWeight * (2 * playedShare - 1),
    form: 1 + confidence * playedShare * clamp(ratingAboveUsual(player) * 0.4, -0.15, 0.15),
    fitness: clamp(player.fitness / 75, 0.6, 1),
  }
}

function developmentAge(player: Player): number {
  return getMainPosition(player) === 'GK' ? player.age - KEEPER_YEARS : player.age
}

type Coaching = Pick<StaffEffects, 'outfieldGrowth' | 'keeperGrowth'>

/** Where the player is heading, from his age, potential, club, coaches, matches and form. */
export function forecastDevelopment(
  player: Player,
  club: Club | undefined,
  coaching: Coaching = NO_STAFF_EFFECTS,
): DevelopmentForecast {
  const factors = developmentFactors(player, club)
  const age = developmentAge(player)
  const form = getPlayerForm(player)
  const rating = ratingAboveUsual(player)
  const coach =
    getMainPosition(player) === 'GK' ? coaching.keeperGrowth : coaching.outfieldGrowth
  const surroundings =
    factors.club * factors.facilities * factors.playing * factors.form * factors.fitness * coach
  const isRegular = form.matches >= MIN_MATCHES_FOR_FORM && form.played >= form.matches * 0.7

  if (
    age <= SETBACK_MAX_AGE &&
    form.matches >= MIN_MATCHES_FOR_FORM &&
    form.played >= form.matches / 2 &&
    rating <= SETBACK_MIN_RATING
  ) {
    const severity = (SETBACK_MIN_RATING - rating) * SETBACK_PER_RATING_POINT + 1
    return { factors, reason: 'setback', perYear: -Math.min(MAX_SETBACK, severity) }
  }
  if (age < GROWTH_END) {
    const perYear = factors.room * factors.age * surroundings
    return { factors, reason: perYear > 0 ? 'growth' : 'stable', perYear }
  }
  if (
    age <= LATE_GROWTH_END &&
    isRegular &&
    rating >= LATE_GROWTH_MIN_RATING &&
    player.fitness >= LATE_GROWTH_MIN_FITNESS
  ) {
    const yearsLeft = (LATE_GROWTH_END + 1 - age) / (LATE_GROWTH_END + 1 - GROWTH_END)
    const perYear = factors.room * LATE_GROWTH * yearsLeft * surroundings
    return { factors, reason: perYear > 0 ? 'lateGrowth' : 'stable', perYear }
  }
  const declineYears = Math.max(0, age - DECLINE_START)
  if (declineYears === 0) return { factors, reason: 'stable', perYear: 0 }
  // A good training center and regular matches slow the decline a little
  const perYear =
    (-declineYears * DECLINE_PER_YEAR_OF_AGE) / (factors.facilities * factors.playing)
  return { factors, reason: 'decline', perYear }
}

const abilityWeights = new Map<PositionCode, Record<Attribute, number>>()

/** What a point of each attribute is worth in the ability of the position. */
function getAbilityWeights(player: Player): Record<Attribute, number> {
  const code = getMainPosition(player)
  const known = abilityWeights.get(code)
  if (known) return known
  const blank = Object.fromEntries(ATTRIBUTES.map((key) => [key, 0])) as Record<Attribute, number>
  const weights = Object.fromEntries(
    ATTRIBUTES.map((key) => [
      key,
      calculateAbility({
        ...player,
        positions: [{ code, familiarity: 100 }],
        attributes: { ...blank, [key]: 1 },
      }),
    ]),
  ) as Record<Attribute, number>
  abilityWeights.set(code, weights)
  return weights
}

/** Spreads a change of ability over the attributes, in proportion to `share`. */
function changeAbility(
  player: Player,
  points: number,
  share: (attribute: Attribute) => number,
  emphasis: (attribute: Attribute) => number,
): Player {
  const weights = getAbilityWeights(player)
  const total = ATTRIBUTES.reduce((sum, key) => sum + weights[key] * share(key), 0)
  const attributes = { ...player.attributes }
  for (const key of ATTRIBUTES) {
    if (weights[key] === 0) continue
    const change = (points / total) * share(key) * emphasis(key)
    attributes[key] = clamp(attributes[key] + change, MIN_ATTRIBUTE, MAX_ATTRIBUTE)
  }
  return { ...player, attributes }
}

/** Attributes that a session makes grow more than the others. */
export function getFocusAttributes(focus: TrainingFocus): (keyof PlayerAttributes)[] {
  return FOCUS_ATTRIBUTES[focus]
}

/** How much more than the others the attributes of a session grow: 0.5 is 50% more. */
export function focusGrowthBonus(intensity: number, sessionCount: number): number {
  return ((intensity / 100) * (sessionCount > 1 ? SHARED_WEEK_RATE : 1)) / UNFOCUSED_SHARE
}

/** How much of the growth each attribute gets; a week without a plan treats all of them alike. */
function trainingEmphasis(sessions: TrainingSession[] | undefined): (key: Attribute) => number {
  if (!sessions) return () => ORDINARY_EFFORT
  return (key) =>
    UNFOCUSED_SHARE *
    sessions
      .filter(({ focus }) => FOCUS_ATTRIBUTES[focus].includes(key))
      .reduce((sum, { intensity }) => sum + focusGrowthBonus(intensity, sessions.length), 1)
}

/** Good and bad years, and good and bad weeks, that nobody can foresee: between 0.4 and 1.6. */
function developmentLuck(player: Player, saveId: string, date: string): number {
  const roll = (key: string) => new SeededRandom(hashSeed(`${saveId}:${player.id}:${key}`)).next()
  const year = 0.65 + 0.7 * roll(`development:${date.slice(0, 4)}`)
  const week = 0.75 + 0.5 * roll(`development:${date.slice(0, 10)}`)
  return year * week
}

export interface DevelopmentContext {
  saveId: string
  date: string
  club: Club | undefined
  /** The manager's plan for the week; the other clubs train in an ordinary way. */
  sessions?: TrainingSession[]
  /** The coaches of the managed club; the other clubs have ordinary ones. */
  coaching?: Coaching
}

/** One week in the evolution of a player. */
export function developPlayer(player: Player, context: DevelopmentContext): Player {
  // Players of imported databases may come incomplete
  const { attributes, hidden, positions } = player as Partial<Player>
  if (!attributes || !hidden || !positions) return player
  const { perYear, reason } = forecastDevelopment(player, context.club, context.coaching)
  if (perYear === 0) return player
  const points = (perYear / WEEKS_PER_YEAR) * developmentLuck(player, context.saveId, context.date)
  if (reason === 'decline') return changeAbility(player, points, (key) => AGING[key], () => 1)

  const weights = getAbilityWeights(player)
  const highest = Math.max(...Object.values(weights))
  const relevance = (key: Attribute) => 0.3 + 0.7 * (weights[key] / highest)
  return changeAbility(
    player,
    points,
    relevance,
    reason === 'setback' ? () => 1 : trainingEmphasis(context.sessions),
  )
}
