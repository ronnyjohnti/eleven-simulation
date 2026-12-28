import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import JSZip from 'jszip'
import type { Club, Save, Venue } from '@eleven/shared-types'
import { createDb } from '@/db'
import { useSaveStore } from '@/stores/useSaveStore'
import { createSaveFile, importSaveFile } from './save-file'

const save: Save = {
  id: 'older-save-test',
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

describe('older save file', () => {
  beforeEach(async () => {
    setActivePinia(createPinia())
    await useSaveStore().createSave(save, {
      databaseId: 'eleven-vanilla',
      leagueId: 'br-serie-a',
      clubId: 'flamengo',
      startDate: save.currentDate,
    })
  })

  it('gives stadiums and kinds of title to a career from before them', async () => {
    const { data } = await createSaveFile(save.id)
    const old = await repack(data, (content) => {
      const tables = content.tables as Record<string, Record<string, unknown>[]>
      delete tables.venues
      for (const club of tables.clubs!) {
        delete club.stadiumId
        delete club.venueBooks
        if (club.id === 'flamengo') {
          club.trophies = [{ id: 't', name: 'Liga', year: 2024, competitionId: 'br-serie-a' }]
        }
      }
      content.schemaVersion = 5
    })
    const imported = await importSaveFile(old)
    await useSaveStore().loadSave(imported.id)
    const world = await readWorld(imported.id)
    const clubs = world.clubs as Club[]
    const venues = new Map((world.venues as Venue[]).map((venue) => [venue.id, venue]))
    expect(venues.size).toBeGreaterThan(10)
    expect(clubs.every(({ stadiumId }) => venues.has(stadiumId ?? ''))).toBe(true)
    expect(clubs.find(({ id }) => id === 'flamengo')!.trophies![0]!.type).toBe('national')
  })
})
