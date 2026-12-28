import type {
  Formation,
  PlayerMatchPerformance,
  TacticalInstruction,
  TacticalStyle,
} from '@eleven/shared-types'
import { positionRank } from '@/utils/playerPositions'
import { formationSlots } from '@/utils/tacticsZones'
import type { MatchDuration } from '@/stores/useMatchSettingsStore'

export const MATCH_SPEED_OPTIONS: Array<{ label: string; labelKey: string; duration: MatchDuration }> = [
  { label: '0.5x', labelKey: 'settings.matchDuration.slow', duration: 'slow' },
  { label: '1x', labelKey: 'settings.matchDuration.normal', duration: 'normal' },
  { label: '2x', labelKey: 'settings.matchDuration.fast', duration: 'fast' },
  { label: '4x', labelKey: 'settings.matchDuration.veryFast', duration: 'very-fast' },
]

export const MATCH_FORMATIONS: Formation[] = [
  '4-3-3',
  '4-4-2',
  '4-2-3-1',
  '3-5-2',
  '5-4-1',
]

export interface TacticalPreset {
  id: string
  style: TacticalStyle
  instructions: TacticalInstruction[]
}

export const TACTICAL_PRESETS: TacticalPreset[] = [
  {
    id: 'all-out',
    style: 'offensive',
    instructions: ['high_press', 'high_defensive_line'],
  },
  { id: 'balanced', style: 'balanced', instructions: ['possession'] },
  {
    id: 'counter',
    style: 'defensive',
    instructions: ['counter_attack', 'long_ball'],
  },
  { id: 'park-bus', style: 'defensive', instructions: ['low_defensive_line'] },
]

export const HORIZONTAL_PITCH_SLOTS: Record<Formation, Array<{ x: number; y: number }>> = {
  '4-3-3': [
    { x: 92, y: 50 },
    { x: 80, y: 82 },
    { x: 82, y: 62 },
    { x: 82, y: 38 },
    { x: 80, y: 18 },
    { x: 67, y: 70 },
    { x: 70, y: 50 },
    { x: 67, y: 30 },
    { x: 38, y: 80 },
    { x: 28, y: 50 },
    { x: 38, y: 20 },
  ],
  '4-4-2': [
    { x: 92, y: 50 },
    { x: 80, y: 82 },
    { x: 82, y: 62 },
    { x: 82, y: 38 },
    { x: 80, y: 18 },
    { x: 60, y: 82 },
    { x: 64, y: 60 },
    { x: 64, y: 40 },
    { x: 60, y: 18 },
    { x: 32, y: 60 },
    { x: 32, y: 40 },
  ],
  '4-2-3-1': [
    { x: 92, y: 50 },
    { x: 80, y: 82 },
    { x: 82, y: 62 },
    { x: 82, y: 38 },
    { x: 80, y: 18 },
    { x: 68, y: 62 },
    { x: 68, y: 38 },
    { x: 46, y: 80 },
    { x: 48, y: 50 },
    { x: 46, y: 20 },
    { x: 28, y: 50 },
  ],
  '3-5-2': [
    { x: 92, y: 50 },
    { x: 82, y: 72 },
    { x: 84, y: 50 },
    { x: 82, y: 28 },
    { x: 62, y: 85 },
    { x: 66, y: 62 },
    { x: 70, y: 50 },
    { x: 66, y: 38 },
    { x: 62, y: 15 },
    { x: 32, y: 60 },
    { x: 32, y: 40 },
  ],
  '5-4-1': [
    { x: 92, y: 50 },
    { x: 78, y: 85 },
    { x: 82, y: 66 },
    { x: 84, y: 50 },
    { x: 82, y: 34 },
    { x: 78, y: 15 },
    { x: 58, y: 80 },
    { x: 62, y: 60 },
    { x: 62, y: 40 },
    { x: 58, y: 20 },
    { x: 28, y: 50 },
  ],
}

export const VERTICAL_PITCH_SLOTS: Record<Formation, Array<{ x: number; y: number }>> = {
  '4-3-3': [
    { x: 50, y: 86 },
    { x: 14, y: 66 },
    { x: 36, y: 71 },
    { x: 64, y: 71 },
    { x: 86, y: 66 },
    { x: 28, y: 47 },
    { x: 50, y: 52 },
    { x: 72, y: 47 },
    { x: 18, y: 24 },
    { x: 50, y: 16 },
    { x: 82, y: 24 },
  ],
  '4-4-2': [
    { x: 50, y: 86 },
    { x: 14, y: 66 },
    { x: 36, y: 71 },
    { x: 64, y: 71 },
    { x: 86, y: 66 },
    { x: 14, y: 48 },
    { x: 36, y: 51 },
    { x: 64, y: 51 },
    { x: 86, y: 48 },
    { x: 39, y: 24 },
    { x: 61, y: 24 },
  ],
  '4-2-3-1': [
    { x: 50, y: 86 },
    { x: 14, y: 66 },
    { x: 36, y: 71 },
    { x: 64, y: 71 },
    { x: 86, y: 66 },
    { x: 36, y: 54 },
    { x: 64, y: 54 },
    { x: 18, y: 34 },
    { x: 50, y: 36 },
    { x: 82, y: 34 },
    { x: 50, y: 17 },
  ],
  '3-5-2': [
    { x: 50, y: 86 },
    { x: 25, y: 69 },
    { x: 50, y: 73 },
    { x: 75, y: 69 },
    { x: 10, y: 48 },
    { x: 30, y: 51 },
    { x: 50, y: 55 },
    { x: 70, y: 51 },
    { x: 90, y: 48 },
    { x: 42, y: 24 },
    { x: 58, y: 24 },
  ],
  '5-4-1': [
    { x: 50, y: 86 },
    { x: 10, y: 66 },
    { x: 30, y: 71 },
    { x: 50, y: 73 },
    { x: 70, y: 71 },
    { x: 90, y: 66 },
    { x: 17, y: 48 },
    { x: 39, y: 51 },
    { x: 61, y: 51 },
    { x: 83, y: 48 },
    { x: 50, y: 24 },
  ],
}

export function calculatePerformanceRating(
  performance: PlayerMatchPerformance,
  won: boolean,
  lost: boolean,
): number {
  return Math.max(
    1,
    Math.min(
      10,
      6 +
        (performance.minutesPlayed > 0 ? (won ? 0.4 : lost ? -0.4 : 0) : 0) +
        performance.goals * 0.9 -
        performance.yellowCards * 0.3 -
        performance.redCards * 2 -
        (performance.injured ? 0.5 : 0),
    ),
  )
}

export function getMatchEventIcon(type: string): string {
  switch (type) {
    case 'goal':
      return 'sports_soccer'
    case 'yellow_card':
    case 'red_card':
      return 'style'
    case 'substitution':
      return 'swap_horiz'
    case 'injury':
      return 'medical_services'
    case 'shot':
    case 'chance':
      return 'target'
    default:
      return 'sports'
  }
}

/**
 * Slot of the formation where each lineup position is drawn, in lineup order. Everyone
 * goes to the closest free slot for the position they play, whatever the lineup order.
 */
export function placeOnFormation(positions: string[], formation: Formation): number[] {
  const slots = formationSlots(formation)
  const cost = (position: string, slotIndex: number): number => {
    const accepted = slots[slotIndex]?.positions ?? []
    const preference = accepted.findIndex((code) => code === position)
    if (preference >= 0) return preference
    return 10 + Math.abs(positionRank(position) - positionRank(accepted[0] ?? 'CM'))
  }

  const pairs = positions
    .flatMap((position, entry) =>
      slots.map((_, slot) => ({ entry, slot, cost: cost(position, slot) })),
    )
    .sort((a, b) => a.cost - b.cost || Math.abs(a.entry - a.slot) - Math.abs(b.entry - b.slot))

  const placed: number[] = []
  const usedSlots = new Set<number>()
  for (const { entry, slot } of pairs) {
    if (placed[entry] !== undefined || usedSlots.has(slot)) continue
    placed[entry] = slot
    usedSlots.add(slot)
  }
  return placed
}
