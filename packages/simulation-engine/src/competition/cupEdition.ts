import type { Club, Competition, CupEntry, CupFormat, Match } from '@eleven/shared-types'
import { SeededRandom } from '../utils/rng'
import { WEEK_MS, drawCupPhase } from './cup'
import { clubsOutsideLeagues, findCupFormatProblem } from './cupFormat'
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
  clubs: Club[]
  /** Clubs that enter by reputation or as champions, usually the ones of the country. */
  isEligible?: (club: Club) => boolean
  /** Clubs of a league in this season. */
  leagueClubIds: (leagueId: string) => string[]
  /** Final table of a league in the season before; without it, reputation decides the places. */
  leagueTable?: (leagueId: string) => string[]
  /** Champion of another cup in the season before. */
  cupChampion?: (cupId: string) => string | undefined
  /** Clubs of another cup in this season. */
  cupClubIds?: (cupId: string) => string[]
  /** Only the first edition has the champions named by the database. */
  isFirstSeason: boolean
}

const isEligible = (club: Club, input: CupEditionInput) => input.isEligible?.(club) ?? true

/** The phase each club enters in, or null when the format cannot be played with these clubs. */
function planEntries(input: CupEditionInput): Record<string, number> | null {
  const { phases } = input.format
  if (findCupFormatProblem(phases, (id) => input.leagueClubIds(id).length)) return null

  const entries = phases.flatMap(({ entries = [] }, index) =>
    entries.map((entry) => ({ entry, phase: index + 1 })),
  )
  const plan = new Map<string, number>()
  const busy = new Set((input.format.notInCups ?? []).flatMap((id) => input.cupClubIds?.(id) ?? []))
  const known = new Set(input.clubs.map(({ id }) => id).filter((id) => !busy.has(id)))
  const enter = (ids: string[], count: number, phase: number) => {
    const free = ids.filter((id) => known.has(id) && !plan.has(id)).slice(0, count)
    for (const id of free) plan.set(id, phase)
    return free.length === count
  }
  const tableOf = (leagueId: string) => {
    const table = input.leagueTable?.(leagueId) ?? []
    if (table.length > 0) return table
    const inLeague = new Set(input.leagueClubIds(leagueId))
    return input.clubs.filter(({ id }) => inLeague.has(id)).map(({ id }) => id)
  }
  // Places of clubs that went to another cup this season
  const vacancies: number[] = []
  for (const { entry, phase } of entries) {
    if (entry.from !== 'clubs') continue
    const ids = entry.clubIds.filter((id) => !busy.has(id))
    if (!enter(ids, ids.length, phase)) return null
    vacancies.push(...Array<number>(entry.clubIds.length - ids.length).fill(phase))
  }
  const withoutChampion: typeof entries = []
  for (const item of entries) {
    const { entry, phase } = item
    if (entry.from !== 'cup') continue
    const champion = input.cupChampion?.(entry.cupId)
    const ids = input.isFirstSeason ? (entry.clubIds ?? []) : champion ? [champion] : []
    if (!enter(ids, 1, phase)) withoutChampion.push(item)
  }
  for (const { entry, phase } of withoutChampion) {
    if (entry.from !== 'cup') continue
    // The best of the league takes the place, and the ones below move up
    const heirs = entry.leagueId ? tableOf(entry.leagueId) : (entry.clubIds ?? [])
    if (!enter(heirs, 1, phase)) return null
  }
  // Without a season to look at, the database says who qualified for the first edition
  const named = new Map<CupEntry, number>()
  const absent = new Set([...plan.keys(), ...busy])
  for (const { entry, phase } of input.isFirstSeason ? entries : []) {
    if (entry.from !== 'league' || !entry.places || !entry.clubIds) continue
    const inLeague = new Set(input.leagueClubIds(entry.leagueId))
    const ids = entry.clubIds.filter((id) => inLeague.has(id) && known.has(id) && !plan.has(id))
    const [first, last] = entry.places
    const taken = ids.slice(0, last - first + 1)
    enter(taken, taken.length, phase)
    named.set(entry, taken.length)
  }
  for (const { entry, phase } of entries) {
    if (entry.from !== 'league') continue
    if (entry.places) {
      const [first, last] = entry.places
      // Who is already in, or plays another cup, leaves the place to the next of the table
      const table = tableOf(entry.leagueId)
        .filter((id) => !absent.has(id))
        .slice(first - 1)
      if (!enter(table, last - first + 1 - (named.get(entry) ?? 0), phase)) return null
    } else {
      const ids = input.leagueClubIds(entry.leagueId).filter((id) => !busy.has(id))
      vacancies.push(...Array<number>(input.leagueClubIds(entry.leagueId).length - ids.length).fill(phase))
      if (!enter(ids, ids.length, phase)) return null
    }
  }

  const tables = entries.flatMap(({ entry }) =>
    entry.from === 'league' && entry.places ? [tableOf(entry.leagueId)] : [],
  )
  for (const [index, phase] of vacancies.entries()) {
    // Each league that sends clubs by position gives one in turn
    const order = tables.map((_, i) => tables[(index + i) % tables.length]!)
    if (!order.some((table) => enter(table, 1, phase))) return null
  }

  const needed = clubsOutsideLeagues(phases)
  const others = input.clubs
    .filter((club) => known.has(club.id) && !plan.has(club.id) && isEligible(club, input))
    .slice(0, needed)
  if (others.length < needed) return null

  const rng = new SeededRandom(input.seed)
  const isOther = new Set(others.map(({ id }) => id))
  const byResult = others
    .map(({ id, reputation }) => ({ id, result: reputation + rng.next() * WINNER_LUCK }))
    .sort((a, b) => b.result - a.result)
    .map(({ id }) => id)
  for (const { entry, phase } of entries) {
    if (entry.from !== 'winners') continue
    const named = input.isFirstSeason ? (entry.clubIds ?? []) : []
    const free = [...new Set([...named.filter((id) => isOther.has(id)), ...byResult])].filter(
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

const DEFAULT_CUP_DAY = 3
const LAST_CUP_DAY = 5

/** Day of week 0 of a cup, between two rounds of the leagues. */
export function cupStartDate(seasonStart: string | Date, format: CupFormat): Date {
  const date = new Date(seasonStart)
  const days = format.daysAfterLeague ?? DEFAULT_CUP_DAY
  date.setUTCDate(date.getUTCDate() + Math.min(LAST_CUP_DAY, Math.max(DEFAULT_CUP_DAY, days)))
  return date
}

/** Cups that leave out the clubs of others come after them, once those clubs are known. */
export function inDrawOrder<T>(cups: T[], formatOf: (cup: T) => Pick<CupFormat, 'notInCups'> | null): T[] {
  const waits = (cup: T) => (formatOf(cup)?.notInCups?.length ? 1 : 0)
  return [...cups].sort((a, b) => waits(a) - waits(b))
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
  // Only a cup of a country can do without its format
  if (!entryPhases && !country) return null
  const clubIds = clubs
    .filter((club) => (entryPhases ? entryPhases[club.id] : isEligible(club, source)))
    .map((club) => club.id)
  if (clubIds.length < 2) return null
  const opening = entryPhases ? format.phases[0] : undefined
  const states = new Map(clubs.map((club) => [club.id, club.state]))
  const draw = drawCupPhase(
    opening,
    entryPhases ? clubIds.filter((clubId) => entryPhases[clubId] === 1) : clubIds,
    {
      dates: (opening?.weeks ?? [0]).map(
        (week) => new Date(startDate.getTime() + week * WEEK_MS),
      ),
      seed,
      round: 1,
      competition: { id, clubIds },
      matches: [],
      stateOf: (clubId) => states.get(clubId),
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
        ...(format.prizes ? { prizes: format.prizes } : {}),
        ...(format.daysAfterLeague ? { daysAfterLeague: format.daysAfterLeague } : {}),
        ...(format.notInCups ? { notInCups: format.notInCups } : {}),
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
    ...(rules.prizes ? { prizes: rules.prizes } : {}),
    ...(rules.daysAfterLeague ? { daysAfterLeague: rules.daysAfterLeague } : {}),
    ...(rules.notInCups ? { notInCups: rules.notInCups } : {}),
  }
}
