import 'fake-indexeddb/auto'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, expect, it } from 'vitest'
import { useActiveDb } from '@/composables/useActiveDb'
import { getClubTactics } from '@/db/repositories/tacticsRepo'
import { useTacticsStore } from './useTacticsStore'

beforeEach(() => {
  localStorage.clear()
  setActivePinia(createPinia())
})

it('stores the setup in the save database, not only in localStorage', async () => {
  const { setActiveSaveId, activeDb } = useActiveDb()
  setActiveSaveId('tactics-test')
  const store = useTacticsStore()
  await store.loadTactics('club')
  store.setFormation('3-5-2')
  store.setSlotPosition(3, 'CB')
  await store.saveSetup('club')

  const record = await getClubTactics(activeDb.value!, 'club')
  expect(record).toMatchObject({ formation: '3-5-2', slotPositions: { 3: 'CB' } })
})
