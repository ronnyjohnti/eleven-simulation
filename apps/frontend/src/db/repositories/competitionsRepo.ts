import type { Competition } from '@eleven/shared-types'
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
