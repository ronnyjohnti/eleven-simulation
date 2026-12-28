import type { Club, Player, TacticalInstruction, TacticalSetup, TacticalStyle } from '@eleven/shared-types'
import { hashSeed } from '../transfer/dates'
import { SeededRandom } from '../utils/rng'
import { calculateAbility } from './strength'
import { bestPosition, familiarityAt, FORMATION_POSITIONS } from './tactics'

/** Points of ability that the taste of a coach is worth against what suits the squad best. */
const TASTE = 2.5
/** What a player out of position gives, compared with a natural one. */
const OUT_OF_POSITION = 0.65

/** Difference between the teams, in points of ability, that changes how they play. */
const CLEAR_DIFFERENCE = 5

const PUSH_FROM_MINUTE = 60
const HOLD_FROM_MINUTE = 75

interface Identity {
  /** The bigger the club, the more it wants the ball. */
  minReputation: number
  maxReputation: number
  weight: number
  instructions: TacticalInstruction[]
}

const IDENTITIES: Identity[] = [
  { minReputation: 0, maxReputation: 100, weight: 3, instructions: [] },
  { minReputation: 55, maxReputation: 100, weight: 3, instructions: ['possession'] },
  { minReputation: 45, maxReputation: 100, weight: 2, instructions: ['high_press'] },
  { minReputation: 70, maxReputation: 100, weight: 1, instructions: ['possession', 'high_press'] },
  { minReputation: 0, maxReputation: 80, weight: 3, instructions: ['counter_attack'] },
  { minReputation: 0, maxReputation: 65, weight: 2, instructions: ['long_ball'] },
]

/** The formation in which the squad has its best eleven, with the taste of the club deciding. */
function chooseFormation(clubId: string, players: Player[], abilities: Map<string, number>): string {
  const ranked = players
    .filter((player) => bestPosition(player) !== 'GK')
    .sort((a, b) => abilities.get(b.id)! - abilities.get(a.id)!)
  let best = { formation: '', score: Number.NEGATIVE_INFINITY }
  for (const [formation, positions] of Object.entries(FORMATION_POSITIONS)) {
    const used = new Set<string>()
    let total = 0
    for (const position of positions.slice(1)) {
      const free = ranked.filter(({ id }) => !used.has(id))
      const natural = free.find((player) => familiarityAt(player, position) > 0)
      const player = natural ?? free[0]
      if (!player) continue
      used.add(player.id)
      total += abilities.get(player.id)! * (natural ? 1 : OUT_OF_POSITION)
    }
    const taste = new SeededRandom(hashSeed(`${clubId}:${formation}`)).next() * TASTE
    const score = total / (positions.length - 1) + taste
    if (score > best.score) best = { formation, score }
  }
  return best.formation
}

function chooseIdentity(clubId: string, reputation: number): TacticalInstruction[] {
  const options = IDENTITIES.filter(
    ({ minReputation, maxReputation }) =>
      reputation >= minReputation && reputation <= maxReputation,
  )
  const total = options.reduce((sum, { weight }) => sum + weight, 0)
  let roll = new SeededRandom(hashSeed(`${clubId}:identity`)).next() * total
  return (options.find(({ weight }) => (roll -= weight) < 0) ?? options[0]!).instructions
}

const bestEleven = (abilities: number[]) => {
  const best = [...abilities].sort((a, b) => b - a).slice(0, 11)
  return best.reduce((sum, ability) => sum + ability, 0) / Math.max(1, best.length)
}

/**
 * How a club of the computer plays: the same way all year, by its squad, size and taste, more
 * careful against who is clearly better and bolder against who is clearly worse.
 */
export function planComputerTactics(
  clubId: string,
  players: Player[],
  opponents: Player[],
  club?: Club,
): TacticalSetup {
  const abilities = new Map(players.map((player) => [player.id, calculateAbility(player)]))
  const difference = bestEleven([...abilities.values()]) - bestEleven(opponents.map(calculateAbility))
  const preference = club?.aiProfile.tacticalPreference
  const usual: TacticalStyle =
    preference === 'offensive' || preference === 'defensive' ? preference : 'balanced'
  const isOutclassed = difference <= -CLEAR_DIFFERENCE
  const style: TacticalStyle = isOutclassed
    ? 'defensive'
    : difference >= CLEAR_DIFFERENCE && usual === 'balanced'
      ? 'offensive'
      : usual
  const identity = chooseIdentity(clubId, club?.reputation ?? 60)
  return {
    formation: club?.aiProfile.formation ?? chooseFormation(clubId, players, abilities),
    style,
    computerStyle: style,
    instructions:
      isOutclassed && !identity.includes('counter_attack') ? ['counter_attack'] : identity,
    lineup: [],
    substitutes: [],
  }
}

/** Who is losing goes forward in the last half hour, and who is winning protects the score. */
export function styleForScore(usual: TacticalStyle, minute: number, lead: number): TacticalStyle {
  if (lead < 0 && minute >= PUSH_FROM_MINUTE) return 'offensive'
  if (lead > 0 && minute >= HOLD_FROM_MINUTE) return 'defensive'
  return usual
}
