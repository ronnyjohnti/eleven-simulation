import Dexie from 'dexie'
import { SCHEMA_V1, SCHEMA_V2, SCHEMA_V3, SCHEMA_V4, SCHEMA_V5, SCHEMA_V6, SCHEMA_V7 } from './schema'

const DB_NAME = 'ElevenSimulation'

const DB_APP_SCHEMA = {
  saves: 'id, updatedAt',
}

/**
 * Apply schema versions and migrations to a provided Dexie instance.
 * Do NOT mutate existing version blocks; always add new ones for changes.
 */
export function bindSchema(db: Dexie): Dexie {
  // Version 1 — initial schema (T-024, T-025)
  db.version(1).stores(SCHEMA_V1)

  // Version 2 — Scout and Youth (Phase 10)
  db.version(2).stores(SCHEMA_V2)

  // Version 3 — Performance Indexes (Phase 15, T-133)
  db.version(3).stores(SCHEMA_V3)

  // Version 4 — Transfer market preferences and obligations
  db.version(4).stores(SCHEMA_V4)

  // Version 5 — Inbox real club messages
  db.version(5).stores(SCHEMA_V5)

  // Version 6 — Stadiums apart from the clubs
  db.version(6).stores(SCHEMA_V6)

  // Version 7 — What happened in each match apart from it, and the old seasons of the players
  db.version(7).stores(SCHEMA_V7)

  return db
}

/**
 * Backward-compatible helper creating a singleton-style database using default name.
 * New code should prefer creating databases per save with a custom name and calling bindSchema().
 */
export function createDatabase(name: string | null | undefined): Dexie {
  if (name) {
    return bindSchema(new Dexie(DB_NAME + '__' + name));
  }

  const db = new Dexie(DB_NAME);
  db.version(1).stores(DB_APP_SCHEMA);

  return db;
}
