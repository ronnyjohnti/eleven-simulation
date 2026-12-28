import {
  FRIENDLY_COMPETITION_ID,
  addToArchive,
  calculateMatchRating,
  competitionAwards,
  createMatchReport,
  currentSeasonCompetitions,
  recordMatch,
  splitOldHistory,
  withAwards,
  withDetails,
  withoutDetails,
} from '@eleven/simulation-engine'
import type {
  Competition,
  DetailedMatch,
  Match,
  MatchReport,
  Player,
  PlayerHistoryEntry,
} from '@eleven/shared-types'
import type { SaveDatabase } from '@/db/saveDatabase'

type MatchTables = Pick<SaveDatabase, 'matches' | 'match_reports'>
type WorldTables = MatchTables &
  Pick<SaveDatabase, 'players' | 'competitions' | 'player_archives'>

/** Saves matches: the light row that every week reads, and the report that only the screens do. */
export async function putMatches(db: MatchTables, matches: Match[]): Promise<void> {
  if (matches.length === 0) return
  const reports = matches.flatMap((match) => createMatchReport(match) ?? [])
  await db.matches.bulkPut(
    matches.map((match) => (match.status === 'live' ? match : withoutDetails(match))),
  )
  if (reports.length > 0) await db.match_reports.bulkPut(reports)
}

export async function getMatchWithDetails(
  db: MatchTables,
  id: string,
): Promise<DetailedMatch | undefined> {
  const [match, report] = await Promise.all([db.matches.get(id), db.match_reports.get(id)])
  return match && withDetails(match, report)
}

export async function getCompetitionWithDetails(
  db: MatchTables,
  competitionId: string,
): Promise<DetailedMatch[]> {
  const [matches, reports] = await Promise.all([
    db.matches.where('competitionId').equals(competitionId).toArray(),
    db.match_reports.where('competitionId').equals(competitionId).toArray(),
  ])
  const byId = new Map<string, MatchReport>(reports.map((report) => [report.id, report]))
  return matches.map((match) => withDetails(match, byId.get(match.id)))
}

/** Matches of the editions in progress and friendlies, which are the only ones the week looks at. */
export async function getCurrentMatches(
  db: Pick<SaveDatabase, 'matches'>,
  competitions: Competition[],
): Promise<Match[]> {
  const ids = currentSeasonCompetitions(competitions).map(({ id }) => id)
  return db.matches
    .where('competitionId')
    .anyOf([...ids, FRIENDLY_COMPETITION_ID])
    .toArray()
}

/** Players with the seasons that the week does not need moved to the archive. */
export async function putPlayersWithoutOldSeasons(
  db: Pick<SaveDatabase, 'players' | 'player_archives'>,
  players: Player[],
): Promise<void> {
  const split = players.map(splitOldHistory)
  const old = split.filter((item) => item.old.length > 0)
  await db.players.bulkPut(split.map(({ player }) => player))
  if (old.length === 0) return
  const archives = await db.player_archives.bulkGet(old.map(({ player }) => player.id))
  await db.player_archives.bulkPut(
    old.map((item, index) => addToArchive(archives[index], item.player.id, item.old)),
  )
}

function clubOf(match: Match, playerId: string, isHome: boolean | undefined, player: Player) {
  if (isHome !== undefined) return isHome ? match.homeClubId : match.awayClubId
  const isIn = (side: 'home' | 'away') =>
    match.tactics?.[side].lineup.some(
      (entry) => (entry.playerId ?? entry.player?.id) === playerId,
    )
  if (isIn('home')) return match.homeClubId
  if (isIn('away')) return match.awayClubId
  return player.clubId === match.homeClubId ? match.homeClubId : match.awayClubId
}

/** The match with the rating of everyone who played, which older saves did not keep. */
function withRatings(match: Match, players: Map<string, Player>): Match {
  const { homeGoals, awayGoals } = match.result ?? { homeGoals: 0, awayGoals: 0 }
  return {
    ...match,
    playerPerformances: (match.playerPerformances ?? []).flatMap((performance) => {
      const player = players.get(performance.playerId)
      if (performance.minutesPlayed <= 0) return []
      if (!player || performance.rating !== undefined) return [performance]
      const isHome =
        clubOf(match, player.id, performance.isHome, player) === match.homeClubId
      const goals = isHome
        ? { scored: homeGoals, conceded: awayGoals }
        : { scored: awayGoals, conceded: homeGoals }
      const rating = calculateMatchRating(player, performance, goals)
      return [{ ...performance, isHome, rating }]
    }),
  }
}

/**
 * The lines of each competition replace the ones that summed a whole season, but where the save
 * no longer knows every match of it.
 */
function mergeHistory(
  known: PlayerHistoryEntry[],
  rebuilt: PlayerHistoryEntry[],
): PlayerHistoryEntry[] {
  const appearancesIn = (entries: PlayerHistoryEntry[], season: string) =>
    entries
      .filter(({ seasonId }) => seasonId === season)
      .reduce((sum, { appearances }) => sum + appearances, 0)
  const seasons = [...new Set([...known, ...rebuilt].map(({ seasonId }) => seasonId))].sort()
  return seasons.flatMap((season) => {
    const source =
      appearancesIn(rebuilt, season) >= appearancesIn(known, season) ? rebuilt : known
    return source.filter(({ seasonId }) => seasonId === season)
  })
}

const withoutBenchCount = ({ competitionId, substituteAppearances }: PlayerHistoryEntry) =>
  competitionId !== undefined && substituteAppearances === undefined

/** Counts, from the reports, who came on in the matches from before the history kept it. */
export async function countOlderBenchEntries(
  db: Pick<SaveDatabase, 'players' | 'match_reports'>,
): Promise<void> {
  const outdated = (await db.players.toArray()).filter((player) =>
    player.history?.some(withoutBenchCount),
  )
  if (outdated.length === 0) return
  const competitionIds = new Set(
    outdated.flatMap(({ history }) =>
      history.filter(withoutBenchCount).map(({ competitionId }) => competitionId!),
    ),
  )
  const entries = new Map<string, number>()
  for (const competitionId of competitionIds) {
    const reports = db.match_reports.where('competitionId').equals(competitionId)
    await reports.each(({ home, away }) => {
      for (const [playerId, rating] of [...home.bench, ...away.bench]) {
        // Without a rating he came on when the match was already over
        if (rating === null) continue
        const key = `${competitionId}:${playerId}`
        entries.set(key, (entries.get(key) ?? 0) + 1)
      }
    })
  }
  await db.players.bulkPut(
    outdated.map((player) => {
      const history = player.history.map((line) => {
        if (!withoutBenchCount(line)) return line
        const key = `${line.competitionId}:${player.id}`
        const left = entries.get(key) ?? 0
        const substituteAppearances = Math.min(left, line.appearances)
        // Who changed clubs during the competition has two lines for the same matches
        entries.set(key, left - substituteAppearances)
        return { ...line, substituteAppearances }
      })
      return { ...player, history }
    }),
  )
}

/** Whether the matches still carry everything that happened in them. */
export async function hasOlderMatches(db: Pick<SaveDatabase, 'matches'>): Promise<boolean> {
  // The whole save is converted at once, so a few rows are enough to know
  const rows = await db.matches.limit(5).toArray()
  return rows.some((match) => match.status !== 'live' && match.stats !== undefined)
}

/**
 * Converts a save from before the reports, all or nothing. It goes one competition at a time, since
 * the matches of many seasons would not fit in the memory of a phone.
 */
export async function convertOlderMatches(db: SaveDatabase): Promise<void> {
  if (!(await hasOlderMatches(db))) return
  await db.transaction(
    'rw',
    [db.matches, db.match_reports, db.players, db.player_archives, db.competitions],
    () => convertMatches(db),
  )
}

async function convertMatches(db: WorldTables): Promise<void> {
  const competitions = new Map((await db.competitions.toArray()).map((item) => [item.id, item]))
  const players = new Map((await db.players.toArray()).map((player) => [player.id, player]))
  const rebuilt = new Map<string, PlayerHistoryEntry[]>()

  for (const competitionId of await db.matches.orderBy('competitionId').uniqueKeys()) {
    const stored = await db.matches.where('competitionId').equals(competitionId as string).toArray()
    const matches = stored.map((match) =>
      match.status === 'simulated' ? withRatings(match, players) : match,
    )
    for (const match of matches) {
      if (match.status !== 'simulated') continue
      const seasonId =
        competitions.get(match.competitionId)?.seasonId ??
        String(new Date(match.date).getUTCFullYear())
      for (const item of match.playerPerformances ?? []) {
        const player = players.get(item.playerId)
        if (!player || item.rating === undefined) continue
        rebuilt.set(
          player.id,
          recordMatch(rebuilt.get(player.id) ?? [], {
            seasonId,
            clubId: clubOf(match, player.id, item.isHome, player),
            competitionId: match.competitionId,
            goals: item.goals,
            assists: item.assists ?? 0,
            yellowCards: item.yellowCards,
            redCards: item.redCards,
            rating: item.rating,
            fromBench: (match.events ?? []).some(
              ({ type, playerId }) => type === 'substitution' && playerId === player.id,
            ),
          }),
        )
      }
    }
    await putMatches(db, matches)
  }

  const current = new Set(
    currentSeasonCompetitions([...competitions.values()]).map(({ id }) => id),
  )
  const withLines = [...players.values()].map((player) => ({
    ...player,
    history: mergeHistory(player.history ?? [], rebuilt.get(player.id) ?? []),
  }))
  const awards = new Map<string, NonNullable<Player['awards']>>()
  for (const competition of competitions.values()) {
    if (current.has(competition.id)) continue
    for (const [id, won] of competitionAwards(competition, withLines)) {
      awards.set(id, [...(awards.get(id) ?? []), ...won])
    }
  }
  await putPlayersWithoutOldSeasons(
    db,
    withLines.map((player) => withAwards(player, awards.get(player.id))),
  )
}
