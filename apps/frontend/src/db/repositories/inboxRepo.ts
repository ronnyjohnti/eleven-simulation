import type { InboxMessage } from '@eleven/shared-types'
import { useActiveDb } from '@/composables/useActiveDb'
import { compareMessages, stampArrival } from '@/utils/inboxOrder'

function table() {
  const { activeDb } = useActiveDb()
  const db = activeDb.value
  if (!db) return null
  return (db as unknown as { inbox_messages: import('dexie').Table<InboxMessage, string> })
    .inbox_messages
}

const inboxRepo = {
  async getByClubId(clubId: string): Promise<InboxMessage[]> {
    const t = table()
    if (!t) return []
    const items = await t.where('clubId').equals(clubId).toArray()
    return items.sort(compareMessages)
  },

  async add(message: InboxMessage): Promise<string | null> {
    const t = table()
    if (!t) return null
    await t.bulkPut(stampArrival([message]))
    return message.id
  },

  async bulkAdd(messages: InboxMessage[]): Promise<void> {
    const t = table()
    if (!t || messages.length === 0) return
    await t.bulkPut(stampArrival(messages))
  },

  async update(id: string, changes: Partial<InboxMessage>): Promise<void> {
    const t = table()
    if (!t) return
    await t.update(id, changes)
  },

  async markAsRead(id: string): Promise<void> {
    const t = table()
    if (!t) return
    await t.update(id, { read: true })
  },

  async markAllAsRead(clubId: string): Promise<void> {
    const t = table()
    if (!t) return
    const items = await t.where('clubId').equals(clubId).toArray()
    const unread = items.filter((item) => !item.read).map((item) => ({ ...item, read: true }))
    if (unread.length > 0) {
      await t.bulkPut(unread)
    }
  },
}

export default inboxRepo
