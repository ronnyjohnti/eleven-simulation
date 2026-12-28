import type { InboxMessage } from '@eleven/shared-types'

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
