import type { Player, PositionCode, TacticalSetup } from '@eleven/shared-types'
import { calculateEffectiveStrength } from './strength'
import { getTacticalModifiers } from './tactics'

/** Change in the team's strength, in percent of its current value. */
export interface SubstitutionImpact {
  attack: number
  defense: number
  possession: number
}

/**
 * Compares the team before and after a substitution with the same strength formula the
 * match uses. `players` must carry their current fitness.
 */
export function projectSubstitutionImpact(
  tactics: TacticalSetup,
  players: Player[],
  outgoingPlayerId: string,
  incomingPlayerId: string,
): SubstitutionImpact | null {
  const playersById = new Map(players.map((player) => [player.id, player]))
  const isStarter = tactics.lineup.some((entry) => entry.playerId === outgoingPlayerId)
  if (!isStarter || !playersById.has(incomingPlayerId)) return null

  const modifiers = getTacticalModifiers(tactics.style, tactics.instructions, tactics.formation)
  const teamStrength = (swap: boolean) => {
    const total = { attack: 0, defense: 0, possession: 0 }
    for (const entry of tactics.lineup) {
      const id = swap && entry.playerId === outgoingPlayerId ? incomingPlayerId : entry.playerId
      const player = id ? playersById.get(id) : undefined
      if (!player) continue
      const strength = calculateEffectiveStrength(
        player,
        entry.position as PositionCode,
        modifiers,
      )
      total.attack += strength.attack
      total.defense += strength.defense
      total.possession += strength.possession
    }
    return total
  }

  const before = teamStrength(false)
  const after = teamStrength(true)
  const change = (from: number, to: number) => (from > 0 ? ((to - from) / from) * 100 : 0)
  return {
    attack: change(before.attack, after.attack),
    defense: change(before.defense, after.defense),
    possession: change(before.possession, after.possession),
  }
}
