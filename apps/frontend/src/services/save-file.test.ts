import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import Dexie from 'dexie'
import JSZip from 'jszip'
import type { Save } from '@eleven/shared-types'
import { createDb, getSaveDbName } from '@/db'
import savesRepo from '@/db/applicationRepos/savesRepo'
import { useCalendarStore } from '@/stores/useCalendarStore'
import { useSaveStore } from '@/stores/useSaveStore'
import { createSaveFile, importSaveFile } from './save-file'

const save: Save = {
  id: 'save-file-test',
  name: 'Minha Carreira',
  version: '1.0.0',
  createdAt: '2025-01-01T00:00:00.000Z',
  updatedAt: '2025-01-01T00:00:00.000Z',
  currentDate: '2025-01-01T00:00:00.000Z',
  playerClubId: 'flamengo',
  careerMode: 'manager',
  gender: 'male',
  seasons: [],
}

async function readWorld(saveId: string) {
  const db = createDb(saveId)
  const world: Record<string, unknown[]> = {}
  for (const table of db.tables) world[table.name] = await table.toArray()
  db.close()
  return world
}

async function repack(data: Uint8Array, change: (content: Record<string, unknown>) => void) {
  const zip = await JSZip.loadAsync(data)
  const content = JSON.parse(await zip.file('save.json')!.async('string'))
  change(content)
  zip.file('save.json', JSON.stringify(content))
  return zip.generateAsync({ type: 'uint8array' })
}

describe('save file', () => {
  beforeEach(async () => {
    setActivePinia(createPinia())
    await useSaveStore().createSave(save, {
      databaseId: 'eleven-vanilla',
      leagueId: 'br-serie-a',
      clubId: 'flamengo',
      startDate: save.currentDate,
    })
  })

  it('restores the whole career as a new save that can go on', async () => {
    const saveStore = useSaveStore()
    await useCalendarStore().advanceWeek()
    const original = await readWorld(save.id)

    const { name, data } = await createSaveFile(save.id)
    expect(name).toBe('Minha_Carreira-2025-01-08.elevensave')
    await saveStore.deleteSave(save.id)
    expect(await Dexie.exists(getSaveDbName(save.id))).toBe(false)

    const imported = await importSaveFile(data)
    expect(imported.id).not.toBe(save.id)
    expect(imported.currentDate).toBe('2025-01-08T00:00:00.000Z')
    expect(await readWorld(imported.id)).toEqual(original)

    await saveStore.loadSave(imported.id)
    await useCalendarStore().loadMatches()
    expect(useCalendarStore().upcomingMatches.filter((m) => m.status === 'live')).toHaveLength(1)
  })

  it('refuses broken files without leaving anything behind', async () => {
    const { data } = await createSaveFile(save.id)
    const before = (await savesRepo.getAll()).length

    await expect(importSaveFile(new Uint8Array([1, 2, 3]))).rejects.toMatchObject({
      code: 'invalid',
    })
    const withoutMatches = await repack(data, (content) => {
      ;(content.tables as Record<string, unknown[]>).matches = []
    })
    await expect(importSaveFile(withoutMatches)).rejects.toMatchObject({ code: 'invalid' })
    const fromTheFuture = await repack(data, (content) => {
      content.schemaVersion = 999
    })
    await expect(importSaveFile(fromTheFuture)).rejects.toMatchObject({ code: 'newerVersion' })
    expect(await savesRepo.getAll()).toHaveLength(before)
  })
})
