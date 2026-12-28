import type { CupEntry, CupPhase } from '@eleven/shared-types'

export const CUP_TEMPLATES = ['knockout', 'groups', 'champions', 'singleTable'] as const
export type CupTemplate = (typeof CUP_TEMPLATES)[number]

export const weeksFrom = (first: number, count: number, interval = 1) =>
  Array.from({ length: count }, (_, index) => first + index * interval)

const ranking = (clubs: number): CupEntry[] => [{ from: 'ranking', clubs }]

/** Knockout phases until the final, a few weeks apart. */
function knockoutPhases(clubs: number, firstWeek: number, finalLegs = 1): CupPhase[] {
  const phases: CupPhase[] = []
  let week = firstWeek
  for (let left = clubs; left >= 2; left /= 2) {
    phases.push({ weeks: weeksFrom(week, left === 2 ? finalLegs : 2) })
    week += 4
  }
  return phases
}

/** Phases to start from; everything in them can be changed in the editor. */
export function cupTemplatePhases(template: CupTemplate): CupPhase[] {
  switch (template) {
    case 'knockout': {
      const [opening, ...others] = knockoutPhases(8, 4)
      return [{ ...opening!, entries: ranking(8) }, ...others]
    }
    case 'groups': {
      const [opening, ...others] = knockoutPhases(16, 20)
      return [
        {
          kind: 'groups',
          groups: 8,
          turns: 2,
          weeks: weeksFrom(4, 6, 2),
          entries: ranking(32),
          qualify: [{ places: [1, 2] }],
        },
        { ...opening!, draw: 'seeded' },
        ...others,
      ]
    }
    case 'champions': {
      return [
        {
          kind: 'swiss',
          weeks: weeksFrom(1, 8, 2),
          entries: ranking(36),
          qualify: [{ places: [1, 8], phase: 3 }, { places: [9, 24] }],
        },
        { weeks: [18, 19], draw: 'seeded' },
        ...knockoutPhases(16, 22),
      ]
    }
    case 'singleTable':
      return [
        {
          kind: 'swiss',
          weeks: weeksFrom(0, 8),
          entries: ranking(16),
          qualify: [{ places: [1, 8] }],
        },
        { weeks: [9], draw: 'seeded' },
        { weeks: [10], draw: 'seeded' },
        { weeks: [11, 12], draw: 'seeded' },
      ]
  }
}

/** Phases of a league that becomes a cup, with the same clubs. */
export function phasesForClubs(clubIds: string[]): CupPhase[] {
  const entries: CupEntry[] = [{ from: 'clubs', clubIds }]
  const count = clubIds.length
  if (count === 2) return [{ weeks: [0], entries }]
  let qualified = 2
  while (qualified * 2 <= count / 2) qualified *= 2
  // With an odd number of clubs someone rests, which only the groups allow
  const isOdd = count % 2 !== 0
  const matchdays = isOdd ? count : Math.min(8, Math.max(1, count - 1))
  const [opening, ...others] = knockoutPhases(qualified, matchdays + 1)
  return [
    {
      kind: isOdd ? 'groups' : 'swiss',
      ...(isOdd ? { groups: 1 } : {}),
      weeks: weeksFrom(0, matchdays),
      entries,
      qualify: [{ places: [1, qualified] }],
    },
    { ...opening!, draw: 'seeded' },
    ...others,
  ]
}

/** Weeks between each matchday and the next, or null when it is not always the same. */
export function weekInterval(weeks: number[]): number | null {
  const [first = 0, second = first + 1] = weeks
  const interval = second - first
  return weeks.every((week, index) => week === first + index * interval) ? interval : null
}
