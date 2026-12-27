import type { CupEntry, CupPhase, CupPhaseKind } from '@eleven/shared-types'

type SizeOf = (leagueId: string) => number

export const phaseKind = (phase: CupPhase | undefined): CupPhaseKind => phase?.kind ?? 'knockout'

const groupCount = (phase: CupPhase) =>
  phaseKind(phase) === 'groups' ? Math.max(1, phase.groups ?? 1) : 1

const placeCount = ([first, last]: [number, number]) => Math.max(0, last - first + 1)

/** How many clubs an entry brings to its phase. */
function entrySize(entry: CupEntry, leagueSize: SizeOf): number {
  if (entry.from === 'clubs') return entry.clubIds.length
  if (entry.from === 'cup') return 1
  if (entry.from !== 'league') return entry.clubs
  return entry.places ? placeCount(entry.places) : leagueSize(entry.leagueId)
}

/** Clubs that go from a phase to each of the later ones. */
function phaseOutput(phase: CupPhase, number: number, size: number): Map<number, number> {
  if (phaseKind(phase) === 'knockout') return new Map([[number + 1, Math.floor(size / 2)]])
  const output = new Map<number, number>()
  for (const { places, best, phase: target = number + 1 } of phase.qualify ?? []) {
    output.set(target, (output.get(target) ?? 0) + (best ?? placeCount(places) * groupCount(phase)))
  }
  return output
}

/** How many clubs play in each phase: who enters and who comes from the earlier ones. */
export function cupPhaseSizes(phases: CupPhase[], leagueSize: SizeOf): number[] {
  const arriving = new Map<number, number>()
  return phases.map((phase, index) => {
    const entering = (phase.entries ?? []).reduce(
      (sum, entry) => sum + entrySize(entry, leagueSize),
      0,
    )
    const size = (arriving.get(index + 1) ?? 0) + entering
    for (const [target, clubs] of phaseOutput(phase, index + 1, size)) {
      arriving.set(target, (arriving.get(target) ?? 0) + clubs)
    }
    return size
  })
}

/** Weeks a group phase needs so that everyone in a group meets. */
export function groupMatchdays(phase: CupPhase, size: number): number {
  const clubs = Math.ceil(size / groupCount(phase))
  return (clubs % 2 === 0 ? clubs - 1 : clubs) * (phase.turns ?? 1)
}

export type CupFormatProblem =
  | 'noPhases'
  | 'noClubs'
  | 'oddClubs'
  | 'unevenGroups'
  | 'matchdays'
  | 'legs'
  | 'qualifiers'
  | 'finalClubs'
  | 'weeksOrder'

/** Every place that qualifies must exist, lead to a later phase and be used only once. */
function hasValidQualifiers(phase: CupPhase, number: number, size: number, phases: number) {
  const rules = phase.qualify ?? []
  const groupSize = size / groupCount(phase)
  const used = new Set<number>()
  for (const { places, best, phase: target = number + 1 } of rules) {
    const [first, last] = places
    if (first < 1 || last < first || last > groupSize) return false
    if (target <= number || target > phases) return false
    if (best !== undefined && (best < 1 || best > placeCount(places) * groupCount(phase))) {
      return false
    }
    for (let place = first; place <= last; place++) {
      if (used.has(place)) return false
      used.add(place)
    }
  }
  return number === phases || rules.length > 0
}

function findPhaseProblem(
  phase: CupPhase,
  number: number,
  size: number,
  phases: number,
): CupFormatProblem | null {
  if (size < 2) return 'noClubs'
  const isLast = number === phases
  if (phaseKind(phase) === 'knockout') {
    if (size % 2 !== 0) return 'oddClubs'
    if (phase.weeks.length < 1 || phase.weeks.length > 2) return 'legs'
    return isLast && size !== 2 ? 'finalClubs' : null
  }
  if (size % groupCount(phase) !== 0 || size / groupCount(phase) < 2) return 'unevenGroups'
  if (phaseKind(phase) === 'swiss') {
    if (size % 2 !== 0) return 'oddClubs'
    if (phase.weeks.length < 1 || phase.weeks.length > size - 1) return 'matchdays'
  } else if (phase.weeks.length !== groupMatchdays(phase, size)) {
    return 'matchdays'
  }
  // The leader of the last phase is the champion, so it can only have one table
  if (isLast && groupCount(phase) > 1) return 'finalClubs'
  return hasValidQualifiers(phase, number, size, phases) ? null : 'qualifiers'
}

/** What stops a format from being played, with the phase where it happens. */
export function findCupFormatProblem(
  phases: CupPhase[],
  leagueSize: SizeOf,
): { problem: CupFormatProblem; phase: number } | null {
  if (phases.length === 0) return { problem: 'noPhases', phase: 1 }
  const sizes = cupPhaseSizes(phases, leagueSize)
  for (const [index, phase] of phases.entries()) {
    const problem = findPhaseProblem(phase, index + 1, sizes[index]!, phases.length)
    if (problem) return { problem, phase: index + 1 }
  }
  let lastWeek = -1
  for (const [index, { weeks }] of phases.entries()) {
    for (const week of weeks) {
      if (!Number.isInteger(week) || week <= lastWeek) {
        return { problem: 'weeksOrder', phase: index + 1 }
      }
      lastWeek = week
    }
  }
  return null
}

const entriesOf = (phases: CupPhase[]) => phases.flatMap(({ entries = [] }) => entries)

/** Clubs of the country that a format needs besides the ones it names or takes from leagues. */
export function clubsOutsideLeagues(phases: CupPhase[]): number {
  return entriesOf(phases).reduce(
    (sum, entry) => sum + (entry.from === 'ranking' || entry.from === 'winners' ? entry.clubs : 0),
    0,
  )
}

/** Clubs left to enter by reputation or as champions, after the named ones and the leagues. */
export function countFreeClubs(
  phases: CupPhase[],
  eligibleIds: string[],
  leagueClubIds: (leagueId: string) => string[],
): number {
  const free = new Set(eligibleIds)
  const entries = entriesOf(phases)
  for (const entry of entries) {
    if (entry.from === 'clubs') entry.clubIds.forEach((id) => free.delete(id))
    if (entry.from === 'league' && !entry.places) {
      leagueClubIds(entry.leagueId).forEach((id) => free.delete(id))
    }
  }
  // Nobody knows yet who will finish in each place, only how many clubs it takes
  const byPlace = entries.reduce((sum, entry) => {
    if (entry.from === 'cup') return sum + 1
    if (entry.from === 'champions') return sum + entry.clubs
    if (entry.from !== 'league' || !entry.places) return sum
    const inLeague = leagueClubIds(entry.leagueId).filter((id) => free.has(id))
    return sum + Math.min(inLeague.length, placeCount(entry.places))
  }, 0)
  return free.size - byPlace
}
