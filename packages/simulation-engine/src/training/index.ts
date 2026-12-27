import type { Player } from '@eleven/shared-types'
import { WEEKLY_FITNESS_RECOVERY_RATE } from '../constants'
import { calculateAbility, getMainPosition } from '../match/strength'

/** Points a week that full intensity adds to an attribute of a teenager far from his potential. */
const MAX_WEEKLY_DEVELOPMENT = 0.2
const FASTEST_DEVELOPMENT_AGE = 18
const DEVELOPMENT_AGE_END = 29
/** Players this far below their potential develop at full speed, and slow down as they approach it. */
const FULL_SPEED_GROWTH = 25
/** Several kinds of session in a week leave less time for each one. */
const SHARED_WEEK_RATE = 0.6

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

/** Most that a session can add to an attribute in a week; age and potential reduce it. */
export function maxWeeklyDevelopment(intensity: number, sessionCount: number): number {
  return MAX_WEEKLY_DEVELOPMENT * (intensity / 100) * (sessionCount > 1 ? SHARED_WEEK_RATE : 1)
}

/** From 0, for who no longer develops, to 1. */
export function developmentRate(player: Player): number {
  const ageRate =
    (DEVELOPMENT_AGE_END - player.age) / (DEVELOPMENT_AGE_END - FASTEST_DEVELOPMENT_AGE)
  const growthRate = (player.hidden.potential - calculateAbility(player)) / FULL_SPEED_GROWTH
  return Math.min(1, Math.max(0, ageRate)) * Math.min(1, Math.max(0, growthRate))
}

/**
 * Apply the club's weekly training plan. Intensity scales attribute growth, which also depends
 * on the player's age and potential, and fitness impact; attributes are capped at 99 and fitness at 100.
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
    const maxDevelopment = maxWeeklyDevelopment(intensity, sessions.length)
    currentRoster = currentRoster.map((p) => {
      const next: Player = {
        ...p,
        attributes: { ...p.attributes },
        hidden: { ...p.hidden },
      }
      const development = maxDevelopment * developmentRate(p)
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
        const specialty = getMainPosition(p) === 'GK' ? 'reflexes' : 'finishing'
        next.attributes[specialty] = Math.min(99, p.attributes[specialty] + development)
      } else if (focus === 'tactical') {
        next.attributes.defending = Math.min(99, p.attributes.defending + development)
        next.attributes.passing = Math.min(99, p.attributes.passing + development)
      }
      return next
    })
  }

  return currentRoster
}
