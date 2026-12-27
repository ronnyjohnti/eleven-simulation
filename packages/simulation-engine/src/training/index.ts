import type { Player } from '@eleven/shared-types'
import { WEEKLY_FITNESS_RECOVERY_RATE } from '../constants'

/** Fitness lost in a week for each point of intensity. */
const FATIGUE: Record<TrainingFocus, number> = {
  physical: 0.04,
  technical: 0.02,
  tactical: 0.02,
  rest: -0.1,
}

export type TrainingFocus = 'physical' | 'technical' | 'tactical' | 'rest'

export interface TrainingSession {
  focus: TrainingFocus
  intensity: number // 0-100
}

export interface TrainingPlan {
  focus: TrainingFocus
  intensity?: number // 0-100, default 50
  clubId?: string
  weekId?: string
  sessions?: TrainingSession[]
}

/**
 * Natural recovery between two weeks, applied to every player of every club.
 * It is proportional to the missing fitness, so tired players regain more, while
 * congested fixtures and heavy training still leave a squad below its peak.
 */
export function applyWeeklyRecovery(players: Player[]): Player[] {
  return players.map((player) => ({
    ...player,
    fitness: Math.min(100, player.fitness + (100 - player.fitness) * WEEKLY_FITNESS_RECOVERY_RATE),
  }))
}

/** The sessions of the week, whether the plan has one or several. */
export function getTrainingSessions(plan: TrainingPlan): TrainingSession[] {
  return plan.sessions && plan.sessions.length > 0
    ? plan.sessions
    : [{ focus: plan.focus, intensity: plan.intensity ?? 50 }]
}

/** Percentage points of fitness that a session gives, or takes when negative. */
export function trainingFitnessChange({ focus, intensity }: TrainingSession): number {
  return -FATIGUE[focus] * intensity
}

/** What the whole week of training does to the fitness; a fitness coach only softens the losses. */
export function weeklyTrainingFitness(sessions: TrainingSession[], fatigueFactor = 1): number {
  const change = sessions.reduce((sum, session) => sum + trainingFitnessChange(session), 0)
  return change < 0 ? change * fatigueFactor : change
}

/** Applies the week of training to the fitness; `developPlayer` takes care of the evolution. */
export function applyTrainingFatigue(
  players: Player[],
  sessions: TrainingSession[],
  fatigueFactor = 1,
): Player[] {
  for (const { intensity } of sessions) {
    if (!Number.isFinite(intensity) || intensity < 0 || intensity > 100) {
      throw new Error('Training intensity must be between 0 and 100')
    }
  }
  const change = weeklyTrainingFitness(sessions, fatigueFactor)
  return players.map((player) => ({
    ...player,
    fitness: Math.max(0, Math.min(100, player.fitness + change)),
  }))
}
