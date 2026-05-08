import Dexie from 'dexie'
import 'fake-indexeddb/auto'
import { SCHEMA_V1 } from './schema'

const DB_NAME = 'ElevenSimulation'

/**
 * Creates and returns the versioned DexieJS database instance.
 * Add new db.version() blocks here for future schema migrations.
 * Never modify existing version blocks — always add new ones.
 */
export function createDatabase(): Dexie {
  const db = new Dexie(DB_NAME)

  // Version 1 — initial schema (T-024, T-025)
  db.version(1).stores(SCHEMA_V1)

  // Future versions go here:
  // db.version(2).stores({ ...SCHEMA_V1, newTable: 'id, field' }).upgrade(tx => { ... })

  return db
}
