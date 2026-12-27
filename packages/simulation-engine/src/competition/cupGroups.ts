import type { CupPhase, Match, Standing } from '@eleven/shared-types'
import { generateLeagueCalendar } from '../calendar'
import type { SeededRandom } from '../utils/rng'
import { phaseKind } from './cupFormat'
import { calculateStandings } from './standings'

export interface GroupPairing {
  homeClubId: string
  awayClubId: string
  matchday: number
  group: number
}

export interface GroupTable {
  group: number
  rows: Standing[]
}

/** Spreads the clubs so that the strongest ones, which come first, fall in different groups. */
function drawGroups(clubIds: string[], groups: number, rng: SeededRandom): string[][] {
  const drawn: string[][] = Array.from({ length: groups }, () => [])
  for (let pot = 0; pot < clubIds.length; pot += groups) {
    rng.shuffle(clubIds.slice(pot, pot + groups)).forEach((id, index) => drawn[index]!.push(id))
  }
  return drawn
}

function roundRobin(clubIds: string[], turns: 1 | 2): Array<Omit<GroupPairing, 'group'>> {
  return generateLeagueCalendar(clubIds, new Date(0), turns).flatMap(({ number, matches }) =>
    matches.map(({ homeClubId, awayClubId }) => ({ homeClubId, awayClubId, matchday: number })),
  )
}

/** Matches of a group phase, or of a single table in which clubs meet only some opponents. */
export function drawGroupPhase(
  phase: CupPhase,
  clubIds: string[],
  rng: SeededRandom,
): GroupPairing[] {
  if (phaseKind(phase) === 'groups') {
    return drawGroups(clubIds, Math.max(1, phase.groups ?? 1), rng).flatMap((ids, group) =>
      roundRobin(rng.shuffle(ids), phase.turns ?? 1).map((pairing) => ({ ...pairing, group })),
    )
  }
  // The first rounds of a complete table never repeat an opponent
  const homeMatches = new Map<string, number>()
  const homes = (id: string) => homeMatches.get(id) ?? 0
  return roundRobin(rng.shuffle(clubIds), 1)
    .filter(({ matchday }) => matchday <= phase.weeks.length)
    .map(({ homeClubId: a, awayClubId: b, matchday }) => {
      const [homeClubId, awayClubId] = homes(b) < homes(a) ? [b, a] : [a, b]
      homeMatches.set(homeClubId, homes(homeClubId) + 1)
      return { homeClubId, awayClubId, matchday, group: 0 }
    })
}

/** Standings of each group of a phase, from its matches. */
export function groupTables(matches: Match[], pointsForWin = 3): GroupTable[] {
  const byGroup = new Map<number, Match[]>()
  for (const match of matches) {
    if (match.matchday === undefined) continue
    const group = match.group ?? 0
    byGroup.set(group, [...(byGroup.get(group) ?? []), match])
  }
  return [...byGroup]
    .sort(([a], [b]) => a - b)
    .map(([group, played]) => {
      const clubIds = [...new Set(played.flatMap((m) => [m.homeClubId, m.awayClubId]))]
      return { group, rows: calculateStandings(played, clubIds, pointsForWin) }
    })
}

export interface RankedClub {
  clubId: string
  group: number
  place: number
}

/** Every club of the phase by its place in the group and then by its results. */
export function rankGroups(tables: GroupTable[]): RankedClub[] {
  return tables
    .flatMap(({ group, rows }) => rows.map((row, index) => ({ row, group, place: index + 1 })))
    .sort(
      (a, b) =>
        a.place - b.place ||
        b.row.points - a.row.points ||
        b.row.goalsFor - b.row.goalsAgainst - (a.row.goalsFor - a.row.goalsAgainst) ||
        b.row.goalsFor - a.row.goalsFor ||
        a.row.clubId.localeCompare(b.row.clubId),
    )
    .map(({ row, group, place }) => ({ clubId: row.clubId, group, place }))
}

/** Clubs that qualify from phase `number`, by the phase they go to. */
export function groupQualifiers(
  phase: CupPhase,
  number: number,
  tables: GroupTable[],
): Map<number, string[]> {
  const ranked = rankGroups(tables)
  const qualified = new Map<number, string[]>()
  for (const { places, best, phase: target = number + 1 } of phase.qualify ?? []) {
    const clubIds = ranked
      .filter(({ place }) => place >= places[0] && place <= places[1])
      .slice(0, best)
      .map(({ clubId }) => clubId)
    qualified.set(target, [...(qualified.get(target) ?? []), ...clubIds])
  }
  return qualified
}
