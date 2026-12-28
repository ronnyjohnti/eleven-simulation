import { describe, expect, it } from 'vitest'
import type { InboxMessage } from '@eleven/shared-types'
import { compareMessages, stampArrival } from '@/utils/inboxOrder'

const message = (id: string, date = '2026-03-08'): InboxMessage => ({
  id,
  clubId: 'club',
  date,
  category: 'press',
  read: false,
})

describe('inbox order', () => {
  it('puts the match report above the messages that arrived before it on the same day', () => {
    const week = stampArrival([message('offer'), message('press')]).map((item) => ({
      ...item,
      receivedAt: item.receivedAt! - 1000,
    }))
    const report = stampArrival([message('report')])
    const ids = [...week, ...report].sort(compareMessages).map(({ id }) => id)
    expect(ids).toEqual(['report', 'offer', 'press'])
  })

  it('puts the career date before the arrival', () => {
    const [old] = stampArrival([message('old', '2026-03-01')])
    expect([old!, message('new')].sort(compareMessages)[0]!.id).toBe('new')
  })
})
