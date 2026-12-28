import type { Venue } from '@eleven/shared-types'

export type PitchLevel = 'poor' | 'regular' | 'good' | 'excellent'

export interface PitchEffects {
  /** Added to the share of the passes that arrive. */
  accuracy: number
  /** How much of the difference in quality between the teams shows. */
  quality: number
  fatigue: number
  injuries: number
}

/** A good pitch is the ordinary one: what the matches are calibrated for. */
const EFFECTS: Record<PitchLevel, PitchEffects> = {
  poor: { accuracy: -0.07, quality: 0.8, fatigue: 1.15, injuries: 1.4 },
  regular: { accuracy: -0.03, quality: 0.92, fatigue: 1.06, injuries: 1.15 },
  good: { accuracy: 0, quality: 1, fatigue: 1, injuries: 1 },
  excellent: { accuracy: 0.02, quality: 1.04, fatigue: 0.97, injuries: 0.9 },
}

/** Patches may give the quality from 0 to 100. Without any, the pitch is a good one. */
export function pitchLevel(quality: Venue['pitchQuality']): PitchLevel {
  if (typeof quality !== 'number') return quality ?? 'good'
  if (quality < 40) return 'poor'
  if (quality < 60) return 'regular'
  return quality < 85 ? 'good' : 'excellent'
}

export const pitchEffects = (quality?: Venue['pitchQuality']): PitchEffects =>
  EFFECTS[pitchLevel(quality)]
