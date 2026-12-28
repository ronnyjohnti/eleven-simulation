import type { DetailedMatch, Match } from '@eleven/shared-types'
import { useActiveDb } from '@/composables/useActiveDb'
import { getCompetitionWithDetails, getMatchWithDetails, putMatches } from '@/services/match-storage'

const database = () => useActiveDb().activeDb.value
const table = () => database()?.matches ?? null

const matchesRepo = {
  async getById(id: string): Promise<Match | undefined> {
    const t = table()
    if (!t) return undefined
    return t.get(id)
  },

  /** With what happened on the pitch, which is saved apart. */
  async getWithDetails(id: string): Promise<DetailedMatch | undefined> {
    const db = database()
    return db ? getMatchWithDetails(db, id) : undefined
  },

  async getByCompetitionIdWithDetails(competitionId: string): Promise<DetailedMatch[]> {
    const db = database()
    return db ? getCompetitionWithDetails(db, competitionId) : []
  },

  async getByClubId(clubId: string): Promise<Match[]> {
    const t = table()
    if (!t) return []
    const home = await t.where('homeClubId').equals(clubId).toArray()
    const away = await t.where('awayClubId').equals(clubId).toArray()
    return [...home, ...away]
  },

  async getByCompetitionId(competitionId: string): Promise<Match[]> {
    const t = table()
    if (!t) return []
    return t.where('competitionId').equals(competitionId).toArray()
  },

  async update(id: string, changes: Partial<Match>): Promise<number> {
    const t = table()
    if (!t) return 0
    return t.update(id, changes)
  },

  async bulkPut(matches: Match[]): Promise<void> {
    const db = database()
    if (db) await putMatches(db, matches)
  },

  async put(match: Match): Promise<void> {
    await matchesRepo.bulkPut([match])
  },
}

export default matchesRepo
