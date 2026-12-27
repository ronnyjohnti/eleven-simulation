import type { Player, PlayerAttributes } from '@eleven/shared-types'
import { calculateAbility, getMainPosition } from '../match/strength'
import { hashSeed } from '../transfer/dates'
import { SeededRandom } from '../utils/rng'

export interface ScoutReport {
  playerId: string
  player?: Player
  /** Ability in the player's own position, as a range that holds the real one. */
  overallEstimate: [number, number]
  /** Absent in the reports made before scouts judged potential. */
  potentialEstimate?: [number, number]
  knownAttributes: Partial<PlayerAttributes>
  accuracy: number // 0-100, from the scout's skill
}

export interface ScoutSkills {
  judgingAbility: number
  judgingPotential: number
}

const OUTFIELD_ATTRIBUTES: Array<keyof PlayerAttributes> = [
  'finishing',
  'passing',
  'defending',
  'speed',
  'physical',
  'technique',
]
const KEEPER_ATTRIBUTES: Array<keyof PlayerAttributes> = [
  'reflexes',
  'physical',
  'passing',
  'technique',
  'speed',
]

const clampSkill = (skill: number) => Math.max(10, Math.min(100, skill))

/** A range that holds the real value somewhere inside, narrower the better the judge is. */
function estimate(value: number, skill: number, widest: number, rng: SeededRandom): [number, number] {
  const width = Math.round(2 + ((100 - skill) / 100) * widest)
  const low = Math.round(value - width * rng.next())
  return [Math.max(1, low), Math.min(99, low + width)]
}

/**
 * The same judge always sees the same range in a player, so asking again reveals nothing.
 * The range starts from what is known of the ability: exact in the club's own players.
 */
export function estimatePotential(
  player: Player,
  judgingPotential: number,
  knownAbility?: [number, number],
): [number, number] {
  const rng = new SeededRandom(hashSeed(`${player.id}:potential`))
  const ability = Math.round(calculateAbility(player))
  // Nobody has less potential than what he already shows
  const potential = Math.max(player.hidden.potential, ability)
  const [low, high] = estimate(potential, clampSkill(judgingPotential), 24, rng)
  const [abilityLow, abilityHigh] = knownAbility ?? [ability, ability]
  return [Math.max(low, abilityLow), Math.max(high, abilityHigh)]
}

/** Report with part of the attributes; the better the scout, the more he sees and the less he errs. */
export function generateScoutReport(
  player: Player,
  { judgingAbility, judgingPotential }: ScoutSkills,
  seed: number,
): ScoutReport {
  const rng = new SeededRandom(seed)
  const accuracy = clampSkill(judgingAbility)
  const attributes = getMainPosition(player) === 'GK' ? KEEPER_ATTRIBUTES : OUTFIELD_ATTRIBUTES
  const revealed = accuracy >= 80 ? attributes.length : accuracy >= 60 ? 4 : accuracy >= 45 ? 3 : 2
  const known: Partial<PlayerAttributes> = {}
  for (const key of rng.shuffle(attributes).slice(0, revealed)) {
    const noise = (rng.next() - 0.5) * (100 - accuracy) * 0.2
    known[key] = Math.max(0, Math.min(99, Math.round(player.attributes[key] + noise)))
  }
  const overallEstimate = estimate(calculateAbility(player), accuracy, 16, rng)
  return {
    playerId: player.id,
    player,
    overallEstimate,
    potentialEstimate: estimatePotential(player, judgingPotential, overallEstimate),
    knownAttributes: known,
    accuracy: Math.round(accuracy),
  }
}
