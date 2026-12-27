import type { Player } from '@eleven/shared-types'
import { WEEKLY_FITNESS_RECOVERY_RATE } from '../constants'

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

/**
 * Apply the club's weekly training plan. Intensity scales attribute growth
 * and fitness impact; attributes are capped at 99 and fitness at 100.
 * Returns new array (does not mutate input).
 */
export function applyWeeklyTraining(players: Player[], plan: TrainingPlan): Player[] {
  const sessions: TrainingSession[] =
    plan.sessions && plan.sessions.length > 0
      ? plan.sessions
      : [{ focus: plan.focus, intensity: plan.intensity ?? 50 }]

  let currentRoster = players

  for (const session of sessions) {
    const focus = session.focus
    const intensity = session.intensity
    if (!Number.isFinite(intensity) || intensity < 0 || intensity > 100) {
      throw new Error('Training intensity must be between 0 and 100')
    }
    const development = (intensity / 100) * (sessions.length > 1 ? 0.6 : 1.0)
    currentRoster = currentRoster.map((p) => {
      const next: Player = {
        ...p,
        attributes: { ...p.attributes },
        hidden: { ...p.hidden },
      }
      if (focus === 'rest') {
        next.fitness = Math.min(100, p.fitness + intensity * 0.1)
        return next
      }
      if (focus === 'physical') {
        next.attributes.physical = Math.min(99, p.attributes.physical + development)
        next.attributes.speed = Math.min(99, p.attributes.speed + development)
        next.fitness = Math.max(0, p.fitness - intensity * 0.04)
      } else if (focus === 'technical') {
        next.attributes.technique = Math.min(99, p.attributes.technique + development)
        next.attributes.passing = Math.min(99, p.attributes.passing + development)
        next.attributes.finishing = Math.min(99, p.attributes.finishing + development)
      } else if (focus === 'tactical') {
        next.attributes.defending = Math.min(99, p.attributes.defending + development)
        next.attributes.passing = Math.min(99, p.attributes.passing + development)
      }
      return next
    })
  }

  return currentRoster
}
