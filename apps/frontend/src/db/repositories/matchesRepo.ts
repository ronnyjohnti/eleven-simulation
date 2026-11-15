import type { Match } from '@eleven/shared-types'
import { useActiveDb } from '@/composables/useActiveDb'

function table() {
  const { activeDb } = useActiveDb()
  const db = activeDb.value
  if (!db) return null
  return (db as unknown as { matches: import('dexie').Table<Match, string> }).matches
}

const matchesRepo = {
  async getById(id: string): Promise<Match | undefined> {
    const t = table()
    if (!t) return undefined
    return t.get(id)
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

  async getAll(): Promise<Match[]> {
    const t = table()
    if (!t) return []
    return t.toArray()
  },

  async getUpcoming(): Promise<Match[]> {
    const t = table()
    if (!t) return []
    return t.filter((m: Match) => m.status === 'scheduled').toArray()
  },

  async getCompleted(): Promise<Match[]> {
    const t = table()
    if (!t) return []
    return t.filter((m: Match) => m.status === 'simulated').toArray()
  },

  async update(id: string, changes: Partial<Match>): Promise<number> {
    const t = table()
    if (!t) return 0
    return (t as unknown as { update: (id: string, changes: unknown) => Promise<number> }).update(id, changes)
  },

  async bulkPut(matches: Match[]): Promise<void> {
    const t = table()
    if (!t) return
    await t.bulkPut(matches)
  },

  async put(match: Match): Promise<void> {
    const t = table()
    if (!t) return
    await t.put(match)
  },
}

export default matchesRepo
