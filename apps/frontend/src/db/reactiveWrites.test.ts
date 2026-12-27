import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import { reactive, ref } from 'vue'
import { createDb } from '@/db'
import { unwrapReactive } from './reactiveWrites'

describe('reactive writes', () => {
  const db = createDb('reactive-writes')
  afterEach(() => db.delete({ disableAutoOpen: false }))

  it('stores and updates objects that came from reactive state', async () => {
    const player = ref({ id: 'p1', positions: [{ code: 'ST' }] })
    const reports = db.table('scout_reports')

    await reports.put({ id: 'r1', player: player.value })
    expect(await reports.get('r1')).toEqual({ id: 'r1', player: { ...player.value } })

    await reports.update('r1', { extra: reactive({ positions: player.value.positions }) })
    expect((await reports.get('r1')).extra).toEqual({ positions: [{ code: 'ST' }] })
  })

  it('does not copy values without proxies', () => {
    const plain = { id: 'p1', nested: { list: [1, 2], date: new Date(0) } }
    expect(unwrapReactive(plain)).toBe(plain)
  })
})
