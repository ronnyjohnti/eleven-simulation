import type { Player, PositionCode } from '@eleven/shared-types'
import { hashSeed } from '../transfer/dates'
import { SeededRandom } from '../utils/rng'
import type { TacticalModifiers } from './tactics'

const NO_TACTICS: TacticalModifiers = {
  possessionBonus: 1,
  attackBonus: 1,
  defenseBonus: 1,
  counterAttackProbability: 0,
  pressingIntensity: 0,
  fatigueRate: 1,
}

export interface EffectiveStrength {
  attack: number
  defense: number
  possession: number
  overall: number
}

const POSITION_WEIGHTS: Record<PositionCode, { att: number; def: number; pos: number }> = {
  GK: { att: 0.0, def: 1.0, pos: 0.1 },
  CB: { att: 0.1, def: 1.0, pos: 0.3 },
  LB: { att: 0.3, def: 0.8, pos: 0.4 },
  RB: { att: 0.3, def: 0.8, pos: 0.4 },
  LWB: { att: 0.4, def: 0.6, pos: 0.5 },
  RWB: { att: 0.4, def: 0.6, pos: 0.5 },
  CDM: { att: 0.2, def: 0.8, pos: 0.8 },
  CM: { att: 0.5, def: 0.5, pos: 1.0 },
  LM: { att: 0.6, def: 0.3, pos: 0.8 },
  RM: { att: 0.6, def: 0.3, pos: 0.8 },
  CAM: { att: 0.8, def: 0.2, pos: 0.9 },
  LW: { att: 0.9, def: 0.1, pos: 0.6 },
  RW: { att: 0.9, def: 0.1, pos: 0.6 },
  CF: { att: 1.0, def: 0.1, pos: 0.4 },
  ST: { att: 1.0, def: 0.1, pos: 0.4 },
}

/** How different the work of two positions is: 0 for the same, up to about 1.5. */
export function positionDistance(a: PositionCode, b: PositionCode): number {
  const from = POSITION_WEIGHTS[a]
  const to = POSITION_WEIGHTS[b]
  return Math.abs(from.att - to.att) + Math.abs(from.def - to.def)
}

/** What the 4-3-3 adds up to, against which the other shapes are compared. */
const REFERENCE_SHAPE = { att: 4.8, def: 6.7 }

export interface TeamShape {
  attack: number
  defense: number
}

/**
 * How offensive the positions of a team are, 1 being those of a 4-3-3. Two teams of the same level
 * in different shapes are still of the same level, so this is kept apart from their quality.
 */
export function teamShape(positions: string[]): TeamShape {
  let att = 0
  let def = 0
  for (const position of positions) {
    const weights = POSITION_WEIGHTS[position as PositionCode] ?? { att: 0.5, def: 0.5 }
    att += weights.att
    def += weights.def
  }
  return {
    attack: Math.max(0.2, att / REFERENCE_SHAPE.att),
    defense: Math.max(0.2, def / REFERENCE_SHAPE.def),
  }
}

/**
 * Calculates the familiarity penalty multiplier.
 * Formula: 0.7 + 0.3 * (familiarity / 100)
 */
export function calculateFamiliarityMultiplier(familiarity: number): number {
  return 0.7 + 0.3 * (familiarity / 100)
}

/** How much of his ability the player delivers with the fitness and morale he has now. */
export function calculateCondition(player: Player): number {
  const fitnessFactor = Math.max(0.1, player.fitness / 100) // Minimum 10% effectiveness
  const moraleFactor = 0.8 + (player.morale / 100) * 0.2 // Ranges from 0.8 (0 morale) to 1.0 (100 morale)
  return fitnessFactor * moraleFactor
}

/**
 * Calculates a player's effective strength in a match based on their raw attributes,
 * the position they are playing, their condition (fitness/morale), position familiarity,
 * and the team's tactical instructions.
 */
export function calculateEffectiveStrength(
  player: Player,
  position: PositionCode,
  tacticalModifiers: TacticalModifiers
): EffectiveStrength {
  const attrs = player.attributes

  // 1. Calculate base raw capabilities
  const rawAttack =
    attrs.finishing * 0.5 + attrs.technique * 0.2 + attrs.speed * 0.2 + attrs.physical * 0.1

  let rawDefense = attrs.defending * 0.6 + attrs.physical * 0.2 + attrs.speed * 0.2
  // Goalkeepers use reflexes instead of defending for their defensive contribution
  if (position === 'GK') {
    rawDefense = attrs.reflexes * 0.8 + attrs.physical * 0.2
  }

  const rawPossession =
    attrs.passing * 0.5 + attrs.technique * 0.3 + attrs.physical * 0.2

  // 2. Calculate condition multiplier (fitness and morale impact)
  const conditionMultiplier = calculateCondition(player)

  // 3. Calculate position familiarity multiplier
  const posFam = player.positions.find((p) => p.code === position)
  const familiarityScore = posFam ? posFam.familiarity : 0 // Out of position players have 0 familiarity by default
  const familiarityMultiplier = calculateFamiliarityMultiplier(familiarityScore)

  const baseMultiplier = conditionMultiplier * familiarityMultiplier

  // 4. Apply positional role weights and tactical bonuses
  const weights = POSITION_WEIGHTS[position] || { att: 0.5, def: 0.5, pos: 0.5 }

  const attack = rawAttack * weights.att * baseMultiplier * tacticalModifiers.attackBonus
  const defense = rawDefense * weights.def * baseMultiplier * tacticalModifiers.defenseBonus
  const possession = rawPossession * weights.pos * baseMultiplier * tacticalModifiers.possessionBonus

  // Overall is a weighted average of their active contributions
  const weightSum = weights.att + weights.def + weights.pos
  const overall = weightSum > 0 ? (attack + defense + possession) / weightSum : 0

  return {
    attack,
    defense,
    possession,
    overall,
  }
}

const RATING_CONSISTENCY = 60
const AVERAGE_BIG_GAME = 60
/** Deviation of the form of the day of a player with no consistency at all. */
const MAX_DAY_DEVIATION = 0.12
const BIG_GAME_EFFECT = 0.1
const MAX_DAY_EFFECT = 0.2

/**
 * What the day does to the player, 1 being his normal self: who is consistent hardly changes, and
 * in the matches that decide something some grow and others disappear. The same match always gives
 * the same day, so a match resumed later goes on as it was.
 */
export function dayForm(player: Player, seed: number, isBigMatch: boolean): number {
  const { consistency = RATING_CONSISTENCY, bigGamePerformance = AVERAGE_BIG_GAME } =
    player.hidden ?? {}
  const rng = new SeededRandom(hashSeed(`${seed}:${player.id}:day`))
  // Three rolls together make extreme days rare
  const luck = rng.next() + rng.next() + rng.next() - 1.5
  const deviation = luck * 2 * MAX_DAY_DEVIATION * (1 - consistency / 100)
  const occasion = isBigMatch ? ((bigGamePerformance - AVERAGE_BIG_GAME) / 100) * BIG_GAME_EFFECT : 0
  return 1 + Math.max(-MAX_DAY_EFFECT, Math.min(MAX_DAY_EFFECT, deviation + occasion))
}

export function getMainPosition(player: Player): PositionCode {
  return [...player.positions].sort((a, b) => b.familiarity - a.familiarity)[0]?.code ?? 'CM'
}

/** What the player gives in a position today, with his fitness and morale. */
export function abilityAt(player: Player, position: PositionCode): number {
  return calculateEffectiveStrength(player, position, NO_TACTICS).overall
}

/** What the player offers in his own position when fully fit, as the match simulator sees it. */
export function calculateAbility(player: Player): number {
  const code = getMainPosition(player)
  return calculateEffectiveStrength(
    { ...player, fitness: 100, morale: 100, positions: [{ code, familiarity: 100 }] },
    code,
    NO_TACTICS,
  ).overall
}
