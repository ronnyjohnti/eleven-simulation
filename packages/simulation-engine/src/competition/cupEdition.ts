import type { Club, Competition, CupFormat, CupPhase, Match } from '@eleven/shared-types'
import { SeededRandom } from '../utils/rng'
import { WEEK_MS, generateCupDraw } from './cup'
import { getDisciplineRules } from './discipline'

/** How much luck counts, in reputation points, for who wins a place as a champion. */
const WINNER_LUCK = 30

export interface CupEditionInput {
  id: string
  name: string
  country: string
  /** Comes from the database of the career, and then from the previous edition in the save. */
  format: CupFormat
  seasonId: string
  /** Day of the matches in week 0. */
  startDate: Date
  seed: number
  /** Clubs that may play in the cup. */
  clubs: Club[]
  /** Clubs of a league in this season. */
  leagueClubIds: (leagueId: string) => string[]
  /** Only the first edition has the champions named by the database. */
  isFirstSeason: boolean
}

/** How many clubs play in each phase: the winners of the previous one and who enters. */
export function cupPhaseSizes(
  phases: CupPhase[],
  leagueSize: (leagueId: string) => number,
): number[] {
  let winners = 0
  return phases.map(({ entries = [] }) => {
    const entering = entries.reduce(
      (sum, entry) => sum + (entry.from === 'league' ? leagueSize(entry.leagueId) : entry.clubs),
      0,
    )
    const size = winners + entering
    winners = Math.floor(size / 2)
    return size
  })
}

export type CupFormatProblem = 'noPhases' | 'oddClubs' | 'finalClubs' | 'weeksOrder'

/** What stops a format from being played, with the phase where it happens. */
export function findCupFormatProblem(
  phases: CupPhase[],
  leagueSize: (leagueId: string) => number,
): { problem: CupFormatProblem; phase: number } | null {
  if (phases.length === 0) return { problem: 'noPhases', phase: 1 }
  const sizes = cupPhaseSizes(phases, leagueSize)
  const odd = sizes.findIndex((size) => size < 2 || size % 2 !== 0)
  if (odd >= 0) return { problem: 'oddClubs', phase: odd + 1 }
  if (sizes.at(-1) !== 2) return { problem: 'finalClubs', phase: phases.length }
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

/** Clubs a format needs besides the ones that enter with their league. */
export function clubsOutsideLeagues(phases: CupPhase[]): number {
  return phases
    .flatMap(({ entries = [] }) => entries)
    .reduce((sum, entry) => sum + (entry.from === 'league' ? 0 : entry.clubs), 0)
}

/** The leagues whose clubs all enter the cup. */
export function cupLeagueIds(phases: CupPhase[]): string[] {
  return phases
    .flatMap(({ entries = [] }) => entries)
    .flatMap((entry) => (entry.from === 'league' ? [entry.leagueId] : []))
}

/** The phase each club enters in, or null when the format cannot be played with these clubs. */
function planEntries(input: CupEditionInput): Record<string, number> | null {
  const { phases } = input.format
  if (findCupFormatProblem(phases, (id) => input.leagueClubIds(id).length)) return null

  const entries = phases.flatMap(({ entries = [] }, index) =>
    entries.map((entry) => ({ entry, phase: index + 1 })),
  )
  const plan = new Map<string, number>()
  for (const { entry, phase } of entries) {
    if (entry.from !== 'league') continue
    for (const id of input.leagueClubIds(entry.leagueId)) plan.set(id, phase)
  }

  const needed = clubsOutsideLeagues(phases)
  const others = input.clubs.filter((club) => !plan.has(club.id)).slice(0, needed)
  if (others.length < needed) return null

  const rng = new SeededRandom(input.seed)
  const isOther = new Set(others.map(({ id }) => id))
  const byResult = others
    .map(({ id, reputation }) => ({ id, result: reputation + rng.next() * WINNER_LUCK }))
    .sort((a, b) => b.result - a.result)
    .map(({ id }) => id)
  for (const { entry, phase } of entries) {
    if (entry.from !== 'winners') continue
    const known = input.isFirstSeason ? (entry.clubIds ?? []) : []
    const free = [...new Set([...known.filter((id) => isOther.has(id)), ...byResult])].filter(
      (id) => !plan.has(id),
    )
    for (const id of free.slice(0, entry.clubs)) plan.set(id, phase)
  }

  // The best ranked clubs skip the most phases
  const ranked = others.filter(({ id }) => !plan.has(id))
  for (const { entry, phase } of [...entries].reverse()) {
    if (entry.from !== 'ranking') continue
    for (const { id } of ranked.splice(0, entry.clubs)) plan.set(id, phase)
  }
  return Object.fromEntries(plan)
}

/** A new edition with its first phase drawn. Without enough clubs it is a plain knockout. */
export function createCupEdition(
  source: CupEditionInput,
): { competition: Competition; matches: Match[] } | null {
  const clubs = [...source.clubs].sort(
    (a, b) => b.reputation - a.reputation || a.id.localeCompare(b.id),
  )
  if (clubs.length < 2) return null
  const { id, name, country, format, seasonId, startDate, seed } = source
  const entryPhases = planEntries({ ...source, clubs })
  const clubIds = clubs
    .map((club) => club.id)
    .filter((clubId) => !entryPhases || entryPhases[clubId] !== undefined)
  const [opening] = entryPhases ? format.phases : []
  const dates = (opening?.weeks ?? [0]).map(
    (week) => new Date(startDate.getTime() + week * WEEK_MS),
  )
  const states = new Map(clubs.map((club) => [club.id, club.state]))
  const draw = generateCupDraw(
    entryPhases ? clubIds.filter((clubId) => entryPhases[clubId] === 1) : clubIds,
    dates[0]!,
    seed,
    1,
    id,
    {
      everyonePlays: entryPhases !== null,
      ...(dates[1] ? { secondLegDate: dates[1] } : {}),
      ...(opening?.regional
        ? {
            region: {
              stateOf: (clubId: string) => states.get(clubId),
              avoidSameState: opening.avoidSameState ?? false,
            },
          }
        : {}),
    },
  )

  const discipline = format.discipline ?? getDisciplineRules(id)
  return {
    matches: draw.matches,
    competition: {
      id,
      name,
      type: 'cup',
      gender: 'male',
      country,
      seasonId,
      clubIds,
      ...(entryPhases ? { entryPhases } : {}),
      rounds: [draw.round],
      rules: {
        teamCount: clubIds.length,
        foreignPlayerLimit: format.foreignPlayerLimit ?? null,
        transferWindows: [],
        promotionSpots: 0,
        relegationSpots: 0,
        pointsForWin: 3,
        // Without the phases, cards are cleared by the numbering of the shorter cup
        discipline: entryPhases ? discipline : { ...discipline, clearYellowsAfterRound: 2 },
        // A format that could not be played now gets another chance in the next edition
        ...(entryPhases ? { cupPhases: format.phases } : { nextCupFormat: format }),
      },
    },
  }
}

/** The format the next edition follows, as kept in the save; null in cups from before formats. */
export function nextCupFormat({ rules }: Competition): CupFormat | null {
  if (rules.nextCupFormat) return rules.nextCupFormat
  if (!rules.cupPhases) return null
  return {
    phases: rules.cupPhases,
    ...(rules.discipline ? { discipline: rules.discipline } : {}),
    foreignPlayerLimit: rules.foreignPlayerLimit,
  }
}
