import type { StaffMember } from '@eleven/shared-types'
import { useActiveDb } from '@/composables/useActiveDb'

function table() {
  const { activeDb } = useActiveDb()
  const db = activeDb.value
  if (!db) return null
  return (db as unknown as { staff: import('dexie').Table<StaffMember, string> }).staff
}

const staffRepo = {
  async getAll(): Promise<StaffMember[]> {
    const t = table()
    if (!t) return []
    return t.toArray()
  },

  async getById(id: string): Promise<StaffMember | undefined> {
    const t = table()
    if (!t) return undefined
    return t.get(id)
  },

  async getByClubId(clubId: string): Promise<StaffMember[]> {
    const t = table()
    if (!t) return []
    return t.where('clubId').equals(clubId).toArray()
  },

  async add(member: StaffMember): Promise<void> {
    const t = table()
    if (!t) return
    await t.add(member as StaffMember & { clubId?: string })
  },

  async put(member: StaffMember): Promise<void> {
    const t = table()
    if (!t) return
    await t.put(member as StaffMember & { clubId?: string })
  },

  async update(id: string, changes: Partial<StaffMember>): Promise<number> {
    const t = table()
    if (!t) return 0
    return t.update(id, changes as Partial<StaffMember> & Record<string, unknown>)
  },

  async remove(id: string): Promise<void> {
    const t = table()
    if (!t) return
    await t.delete(id)
  },
}

export default staffRepo
