import type { Club, Competition, CupEntry, Match } from '@eleven/shared-types'
import { groupTables, rankGroups } from './cupGroups'

type PhaseEntry = Extract<CupEntry, { from: 'cupPhase' }>

/** Another cup of the season, with its matches. */
export type FindCup = (cupId: string) => { cup: Competition; matches: Match[] } | undefined

/** Who leaves a cup in a phase, or null while the phase is not over. */
function leavers(cup: Competition, matches: Match[], { phase, places }: PhaseEntry) {
  if (cup.rounds.length <= phase && !cup.championId) return null
  const played = matches.filter((match) => match.round === phase)
  if (places) {
    return rankGroups(groupTables(played, cup.rules.pointsForWin))
      .filter(({ place }) => place >= places[0] && place <= places[1])
      .map(({ clubId }) => clubId)
  }
  const staying = new Set(
    Object.entries(cup.phaseClubs ?? {}).flatMap(([number, ids]) =>
      Number(number) > phase ? ids : [],
    ),
  )
  return [...new Set(played.flatMap((m) => [m.homeClubId, m.awayClubId]))].filter(
    (id) => !staying.has(id),
  )
}

/**
 * The cup with the clubs that come from others for its next phase, which are only known when the
 * phase where they play ends. Returns null while it has to wait for them.
 */
export function withArrivals(
  cup: Competition,
  findCup: FindCup,
  clubs: Club[],
): Competition | null {
  const phase = cup.rounds.length + 1
  const entries = (cup.rules.cupPhases?.[phase - 1]?.entries ?? []).filter(
    (entry): entry is PhaseEntry => entry.from === 'cupPhase',
  )
  if (entries.length === 0) return cup

  const inCup = new Set(cup.clubIds)
  const reputation = new Map(clubs.map((club) => [club.id, club.reputation]))
  const byReputation = (a: string, b: string) =>
    (reputation.get(b) ?? 0) - (reputation.get(a) ?? 0) || a.localeCompare(b)
  const arrivals: string[] = []
  for (const entry of entries) {
    const source = findCup(entry.cupId)
    const leaving = source ? leavers(source.cup, source.matches, entry) : []
    if (!leaving) return null
    const free = leaving.filter((id) => !inCup.has(id)).slice(0, entry.clubs)
    free.forEach((id) => inCup.add(id))
    // Without the other cup, or enough clubs from it, the best ones left complete the phase
    const others = clubs
      .map(({ id }) => id)
      .filter((id) => !inCup.has(id) && !source?.cup.clubIds.includes(id))
      .sort(byReputation)
      .slice(0, entry.clubs - free.length)
    others.forEach((id) => inCup.add(id))
    arrivals.push(...free, ...others)
  }
  const clubIds = [...cup.clubIds, ...arrivals].sort(byReputation)
  return {
    ...cup,
    clubIds,
    entryPhases: {
      ...cup.entryPhases,
      ...Object.fromEntries(arrivals.map((id) => [id, phase])),
    },
    rules: { ...cup.rules, teamCount: clubIds.length },
  }
}
