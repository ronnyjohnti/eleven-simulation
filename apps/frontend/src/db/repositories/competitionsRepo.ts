import type { Competition } from '@eleven/shared-types'
import { currentSeasonCompetitions } from '@eleven/simulation-engine'
import { useActiveDb } from '@/composables/useActiveDb'

function table() {
  const { activeDb } = useActiveDb()
  const db = activeDb.value
  if (!db) return null
  return (db as unknown as { competitions: import('dexie').Table<Competition, string> }).competitions
}

const competitionsRepo = {
  async getById(id: string): Promise<Competition | undefined> {
    const t = table()
    if (!t) return undefined
    return t.get(id)
  },

  async getAll(): Promise<Competition[]> {
    const t = table()
    if (!t) return []
    return t.toArray()
  },

  /** Latest edition of each competition; past seasons stay stored but are left out. */
  async getCurrentSeason(): Promise<Competition[]> {
    return currentSeasonCompetitions(await competitionsRepo.getAll())
  },

  async update(id: string, changes: Partial<Competition>): Promise<number> {
    const t = table()
    if (!t) return 0
    return (t as unknown as { update: (id: string, changes: unknown) => Promise<number> }).update(id, changes)
  },

  async put(competition: Competition): Promise<void> {
    const t = table()
    if (!t) return
    await t.put(competition)
  },

  async bulkPut(items: Competition[]): Promise<void> {
    const t = table()
    if (!t) return
    await t.bulkPut(items)
  },
}

export default competitionsRepo
