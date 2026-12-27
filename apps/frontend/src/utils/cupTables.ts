import type { Competition, Match } from '@eleven/shared-types'
import { groupTables, phaseKind } from '@eleven/simulation-engine'

export interface PhaseZone {
  first: number
  last: number
  /** Phase the clubs go to. */
  phase: number
  /** Only so many of these places qualify, comparing the groups. */
  best?: number
  color: string
}

export interface CupPhaseTables {
  round: number
  zones: PhaseZone[]
  tables: Array<{
    group: number
    /** The cup as seen by one group, for the league table. */
    competition: Competition
    matches: Match[]
  }>
}

const COLORS = ['border-l-primary', 'border-l-secondary', 'border-l-tertiary']

/** The tables of the group and single table phases already drawn, the latest one first. */
export function cupPhaseTables(cup: Competition, matches: Match[]): CupPhaseTables[] {
  const phases = cup.rules.cupPhases ?? []
  return phases
    .flatMap((phase, index) => {
      const round = index + 1
      const played = matches.filter((match) => match.round === round)
      if (phaseKind(phase) === 'knockout' || played.length === 0) return []
      return [
        {
          round,
          zones: (phase.qualify ?? []).map(({ places, best, phase: target }, position) => ({
            first: places[0],
            last: places[1],
            phase: target ?? round + 1,
            ...(best === undefined ? {} : { best }),
            color: COLORS[position % COLORS.length]!,
          })),
          tables: groupTables(played, cup.rules.pointsForWin).map(({ group, rows }) => ({
            group,
            competition: { ...cup, clubIds: rows.map(({ clubId }) => clubId) },
            // The table reads each matchday as a round
            matches: played
              .filter((match) => (match.group ?? 0) === group)
              .map((match) => ({ ...match, round: match.matchday ?? 1 })),
          })),
        },
      ]
    })
    .reverse()
}
