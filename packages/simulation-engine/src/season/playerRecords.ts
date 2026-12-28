import type {
  Competition,
  Player,
  PlayerArchive,
  PlayerAward,
  PlayerAwardType,
  PlayerHistoryEntry,
} from '@eleven/shared-types'

/** Seasons that stay with the player; the market looks at the last ones. */
const SEASONS_AT_HAND = 2
/** Below this share of the matches of who played most, a good rating is not an award. */
const MIN_SHARE_FOR_MVP = 0.5

export interface PlayerMatchNumbers {
  seasonId: string
  clubId: string
  competitionId: string
  goals: number
  assists: number
  yellowCards: number
  redCards: number
  rating: number
  /** Whether he came on during the match. */
  fromBench: boolean
}

const round = (value: number) => Math.round(value * 100) / 100

/** Adds a match to the line of the season, club and competition where it was played. */
export function recordMatch(
  history: PlayerHistoryEntry[],
  { seasonId, clubId, competitionId, rating, fromBench, ...numbers }: PlayerMatchNumbers,
): PlayerHistoryEntry[] {
  const isSame = (entry: PlayerHistoryEntry) =>
    entry.seasonId === seasonId && entry.clubId === clubId && entry.competitionId === competitionId
  const before = history.find(isSame)
  const appearances = (before?.appearances ?? 0) + 1
  const entry: PlayerHistoryEntry = {
    seasonId,
    clubId,
    competitionId,
    appearances,
    substituteAppearances: (before?.substituteAppearances ?? 0) + Number(fromBench),
    goals: (before?.goals ?? 0) + numbers.goals,
    assists: (before?.assists ?? 0) + numbers.assists,
    yellowCards: (before?.yellowCards ?? 0) + numbers.yellowCards,
    redCards: (before?.redCards ?? 0) + numbers.redCards,
    averageRating: round(
      ((before?.averageRating ?? 0) * (appearances - 1) + rating) / appearances,
    ),
  }
  return before ? history.map((item) => (item === before ? entry : item)) : [...history, entry]
}

export type PlayerTotals = Required<
  Omit<PlayerHistoryEntry, 'seasonId' | 'clubId' | 'competitionId'>
>

/** Sum of the given lines, with the rating weighted by the matches. */
export function sumHistory(entries: PlayerHistoryEntry[]): PlayerTotals {
  const sum = (value: (entry: PlayerHistoryEntry) => number) =>
    entries.reduce((total, entry) => total + value(entry), 0)
  const appearances = sum((entry) => entry.appearances)
  return {
    appearances,
    substituteAppearances: sum((entry) => entry.substituteAppearances ?? 0),
    goals: sum((entry) => entry.goals),
    assists: sum((entry) => entry.assists),
    yellowCards: sum((entry) => entry.yellowCards ?? 0),
    redCards: sum((entry) => entry.redCards ?? 0),
    averageRating: appearances
      ? sum((entry) => entry.averageRating * entry.appearances) / appearances
      : 0,
  }
}

/** Lines of each season, the latest first. */
export function historyBySeason(
  history: PlayerHistoryEntry[] = [],
): { seasonId: string; entries: PlayerHistoryEntry[] }[] {
  const seasons = [...new Set(history.map(({ seasonId }) => seasonId))].sort((a, b) =>
    b.localeCompare(a),
  )
  return seasons.map((seasonId) => ({
    seasonId,
    entries: history.filter((entry) => entry.seasonId === seasonId),
  }))
}

/** Splits off the seasons that the week no longer needs to read. */
export function splitOldHistory(player: Player): {
  player: Player
  old: PlayerHistoryEntry[]
} {
  const seasons = historyBySeason(player.history)
  const kept = new Set(
    seasons.slice(0, player.retired ? 0 : SEASONS_AT_HAND).map(({ seasonId }) => seasonId),
  )
  const old = player.history.filter(({ seasonId }) => !kept.has(seasonId))
  if (old.length === 0) return { player, old }
  return {
    player: { ...player, history: player.history.filter(({ seasonId }) => kept.has(seasonId)) },
    old,
  }
}

export const addToArchive = (
  archive: PlayerArchive | undefined,
  id: string,
  old: PlayerHistoryEntry[],
): PlayerArchive => ({ id, history: [...(archive?.history ?? []), ...old] })

/** Individual awards of an edition that ended, by player. */
export function competitionAwards(
  competition: Pick<Competition, 'id' | 'name' | 'seasonId'>,
  players: Pick<Player, 'id' | 'history'>[],
): Map<string, PlayerAward[]> {
  const rows = players.flatMap(({ id, history }) => {
    const entries = history.filter(({ competitionId }) => competitionId === competition.id)
    if (entries.length === 0) return []
    // Who changed clubs during it is awarded by the one he played most for
    const main = entries.reduce((top, item) => (item.appearances > top.appearances ? item : top))
    return [{ id, clubId: main.clubId, ...sumHistory(entries) }]
  })
  const minimum = Math.max(0, ...rows.map((row) => row.appearances)) * MIN_SHARE_FOR_MVP
  const awards = new Map<string, PlayerAward[]>()
  const award = (type: PlayerAwardType, valueOf: (row: (typeof rows)[number]) => number) => {
    const [best] = rows
      .filter((row) => valueOf(row) > 0)
      .sort((a, b) => valueOf(b) - valueOf(a) || a.appearances - b.appearances)
    if (!best) return
    awards.set(best.id, [
      ...(awards.get(best.id) ?? []),
      {
        type,
        competitionId: competition.id,
        competitionName: competition.name,
        seasonId: competition.seasonId,
        clubId: best.clubId,
        value: round(valueOf(best)),
      },
    ])
  }
  award('topScorer', (row) => row.goals)
  award('topAssists', (row) => row.assists)
  award('mvp', (row) => (row.appearances >= minimum ? row.averageRating : 0))
  return awards
}

export function withAwards(player: Player, won: PlayerAward[] | undefined): Player {
  if (!won) return player
  const known = new Set((player.awards ?? []).map((item) => `${item.type}:${item.competitionId}`))
  const added = won.filter((item) => !known.has(`${item.type}:${item.competitionId}`))
  return added.length > 0 ? { ...player, awards: [...(player.awards ?? []), ...added] } : player
}
