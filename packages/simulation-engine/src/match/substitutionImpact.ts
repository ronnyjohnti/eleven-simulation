import type { Player, PositionCode, TacticalSetup } from '@eleven/shared-types'
import { calculateEffectiveStrength } from './strength'
import { getTacticalModifiers } from './tactics'

/** Change in the team's strength, in percent of its current value. */
export interface TacticsImpact {
  attack: number
  defense: number
  possession: number
}

type Tactics = Pick<TacticalSetup, 'formation' | 'style' | 'instructions' | 'lineup'>

/**
 * Compares the team of now with the one the manager is planning, with the same strength formula
 * the match uses. `players` must carry their current fitness, and the lineups only who is playing.
 */
export function projectTacticsImpact(
  current: Tactics,
  planned: Tactics,
  players: Player[],
): TacticsImpact {
  const playersById = new Map(players.map((player) => [player.id, player]))
  const teamStrength = ({ formation, style, instructions, lineup }: Tactics) => {
    const modifiers = getTacticalModifiers(style, instructions, formation)
    const total = { attack: 0, defense: 0, possession: 0 }
    for (const entry of lineup) {
      const player = entry.playerId ? playersById.get(entry.playerId) : undefined
      if (!player) continue
      const strength = calculateEffectiveStrength(player, entry.position as PositionCode, modifiers)
      total.attack += strength.attack
      total.defense += strength.defense
      total.possession += strength.possession
    }
    return total
  }

  const before = teamStrength(current)
  const after = teamStrength(planned)
  const change = (from: number, to: number) => (from > 0 ? ((to - from) / from) * 100 : 0)
  return {
    attack: change(before.attack, after.attack),
    defense: change(before.defense, after.defense),
    possession: change(before.possession, after.possession),
  }
}
