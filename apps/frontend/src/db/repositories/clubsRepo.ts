import type { Club } from '@eleven/shared-types'
import { useActiveDb } from '@/composables/useActiveDb'

function table() {
  const { activeDb } = useActiveDb()
  const db = activeDb.value
  if (!db) return null
  return (db as unknown as { clubs: import('dexie').Table<Club, string> }).clubs
}

const clubsRepo = {
  async getAll(): Promise<Club[]> {
    const t = table()
    if (!t) return []
    return t.toArray()
  },

  async getById(id: string): Promise<Club | undefined> {
    const t = table()
    if (!t) return undefined
    return t.get(id)
  },

  async bulkPut(clubs: Club[]): Promise<void> {
    const t = table()
    if (!t) return
    await t.bulkPut(clubs)
  },

  async put(club: Club): Promise<void> {
    const t = table()
    if (!t) return
    await t.put(club)
  },

  async update(id: string, changes: Partial<Club>): Promise<number> {
    const t = table()
    if (!t) return 0
    return t.update(id, changes)
  },
}

export default clubsRepo
