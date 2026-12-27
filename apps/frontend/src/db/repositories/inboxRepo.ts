import type { InboxMessage } from '@eleven/shared-types'
import { useActiveDb } from '@/composables/useActiveDb'

function table() {
  const { activeDb } = useActiveDb()
  const db = activeDb.value
  if (!db) return null
  return (db as unknown as { inbox_messages: import('dexie').Table<InboxMessage, string> })
    .inbox_messages
}

/**
 * Marks when the messages arrived: the newest batch comes first in the inbox, and the first message
 * of a batch comes before the others of it.
 */
export function stampArrival(messages: InboxMessage[]): InboxMessage[] {
  const now = Date.now()
  return messages.map((message, index) => ({
    ...message,
    receivedAt: now + messages.length - 1 - index,
  }))
}

/** Newest first: by career date and then by order of arrival. */
export function compareMessages(a: InboxMessage, b: InboxMessage): number {
  return Date.parse(b.date) - Date.parse(a.date) || (b.receivedAt ?? 0) - (a.receivedAt ?? 0)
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
