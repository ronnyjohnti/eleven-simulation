import type { Player, PlayerAttributes } from '@eleven/shared-types'
import { SeededRandom } from '../utils/rng'

// STUB: deterministic scout report for build-health.

export interface ScoutReport {
  playerId: string
  player?: Player
  overallEstimate: [number, number] // low-high range
  knownAttributes: Partial<PlayerAttributes>
  potentialHint?: string
  accuracy: number // 0-100 based on scout skill
}

/**
 * Generate a scout report with partially revealed attributes.
 * Deterministic via seed; accuracy improves with scoutSkill (0-100).
 */
export function generateScoutReport(player: Player, scoutSkill: number, seed: number): ScoutReport {
  const rng = new SeededRandom(seed)
  const accuracy = Math.max(10, Math.min(100, scoutSkill))
  const revealCount = accuracy >= 80 ? 6 : accuracy >= 50 ? 4 : 2

  const attrs: Array<keyof PlayerAttributes> = [
    'finishing',
    'passing',
    'defending',
    'speed',
    'physical',
    'technique',
    'reflexes',
  ]
  const shuffled = rng.shuffle(attrs)
  const known: Partial<PlayerAttributes> = {}
  for (let i = 0; i < Math.min(revealCount, shuffled.length); i++) {
    const key = shuffled[i]
    if (key !== undefined) {
      const val = player.attributes[key]
      // add small noise based on inaccuracy
      const noise = Math.round((rng.next() - 0.5) * (100 - accuracy) * 0.2)
      known[key] = Math.max(0, Math.min(99, val + noise))
    }
  }

  const avg = Math.round(
    (player.attributes.finishing +
      player.attributes.passing +
      player.attributes.defending +
      player.attributes.speed +
      player.attributes.physical +
      player.attributes.technique) /
      6,
  )
  const spread = accuracy >= 80 ? 3 : accuracy >= 50 ? 6 : 10
  const low = Math.max(0, avg - spread)
  const high = Math.min(99, avg + spread)

  return {
    playerId: player.id,
    player,
    overallEstimate: [low, high],
    knownAttributes: known,
    accuracy,
  }
}
