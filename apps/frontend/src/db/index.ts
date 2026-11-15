import Dexie from 'dexie'
import { bindSchema } from '@eleven/database-schema'

/**
 * Factory: creates (or opens) an IndexedDB instance for a specific save.
 * Each save uses isolated database: `ElevenSimulation__<saveId>`
 */
export function createDb(saveId: string): Dexie {
  const db = new Dexie(`ElevenSimulation__${saveId}`)
  return bindSchema(db)
}

/**
 * Global saves database (no suffix). Holds `saves` metadata only.
 */
export function createSavesDb(): Dexie {
  const db = new Dexie('ElevenSimulation')
  // saves schema is defined in database-schema/migrations for name=null case
  // but we apply it directly here to avoid coupling to createDatabase side effects
  db.version(1).stores({
    saves: 'id, updatedAt',
  })
  return db
}
