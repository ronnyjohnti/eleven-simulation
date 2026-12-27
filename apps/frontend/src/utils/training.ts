import type { Player } from '@eleven/shared-types'
import {
  WEEKLY_FITNESS_RECOVERY_RATE,
  type DevelopmentForecast,
  type TrainingFocus,
  type TrainingSession,
} from '@eleven/simulation-engine'

export const TRAINING_FOCI: { id: TrainingFocus; icon: string }[] = [
  { id: 'physical', icon: 'fitness_center' },
  { id: 'technical', icon: 'sports_soccer' },
  { id: 'tactical', icon: 'strategy' },
  { id: 'rest', icon: 'hotel' },
]

export const TRAINING_PRESETS: { id: string; icon: string; sessions: TrainingSession[] }[] = [
  {
    id: 'balanced',
    icon: 'balance',
    sessions: [
      { focus: 'physical', intensity: 40 },
      { focus: 'technical', intensity: 40 },
      { focus: 'tactical', intensity: 40 },
    ],
  },
  {
    id: 'intense',
    icon: 'bolt',
    sessions: [
      { focus: 'physical', intensity: 80 },
      { focus: 'technical', intensity: 80 },
    ],
  },
  {
    id: 'matchWeek',
    icon: 'event',
    sessions: [
      { focus: 'tactical', intensity: 50 },
      { focus: 'rest', intensity: 30 },
    ],
  },
  { id: 'recovery', icon: 'hotel', sessions: [{ focus: 'rest', intensity: 100 }] },
]

/** Below this the player already loses much of his strength in a match. */
export const TIRED_FITNESS = 75

export function isSamePlan(a: TrainingSession[], b: TrainingSession[]): boolean {
  return (
    a.length === b.length &&
    a.every(({ focus, intensity }) =>
      b.some((other) => other.focus === focus && other.intensity === intensity),
    )
  )
}

/** Fitness for the next week, before any match, with what the training gives or takes. */
export function nextWeekFitness(player: Player, trainingChange: number): number {
  const rested = player.fitness + (100 - player.fitness) * WEEKLY_FITNESS_RECOVERY_RATE
  return Math.max(0, Math.min(100, rested + trainingChange))
}

export type DevelopmentTrend = 'fast' | 'up' | 'stable' | 'down' | 'fall'

/** Coarse on purpose: the exact pace would give away the hidden potential. */
export function developmentTrend({ perYear }: DevelopmentForecast): DevelopmentTrend {
  if (perYear >= 3) return 'fast'
  if (perYear >= 0.5) return 'up'
  if (perYear > -0.5) return 'stable'
  return perYear > -1.5 ? 'down' : 'fall'
}
