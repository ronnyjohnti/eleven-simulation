import Dexie from 'dexie'
import type { Save } from '@eleven/shared-types'
import { acceptReactiveWrites } from '@/db/reactiveWrites'

let savesDb: Dexie | null = null

function getSavesDb(): Dexie {
  if (savesDb) return savesDb
  savesDb = new Dexie('ElevenSimulation')
  savesDb.version(1).stores({
    saves: 'id, updatedAt',
  })
  acceptReactiveWrites(savesDb)
  return savesDb
}

function savesTable() {
  return (getSavesDb() as unknown as { saves: Dexie.Table<Save, string> }).saves
}

const savesRepo = {
  async create(save: Save): Promise<void> {
    await savesTable().put(save)
  },

  async getById(id: string): Promise<Save | undefined> {
    return savesTable().get(id)
  },

  async getAll(): Promise<Save[]> {
    return savesTable().toArray()
  },

  async delete(id: string): Promise<void> {
    await savesTable().delete(id)
  },

  async update(id: string, changes: Partial<Save>): Promise<number> {
    return savesTable().update(id, changes)
  },
}

export default savesRepo
