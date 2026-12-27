import Dexie, { type EntityTable } from 'dexie'
import type { Club, Competition, Player } from '@eleven/shared-types'
import type { DatabaseDefinition, ImportPayload } from '@eleven/database-schema'

const CUSTOM_DB_INDEX_KEY = 'eleven:custom-databases:index'
/** Where the bases were before; local storage has no room for the biggest ones. */
const OLD_PAYLOAD_PREFIX = 'eleven:custom-databases:payload:'

type Payload = Omit<StoredCustomDatabase, 'definition'>

class CustomDatabasesDb extends Dexie {
  payloads!: EntityTable<Payload & { id: string }, 'id'>

  constructor() {
    super('ElevenSimulation__CustomDatabases')
    this.version(1).stores({ payloads: 'id' })
  }
}

const payloadsDb = new CustomDatabasesDb()

function readOldPayload(id: string): Partial<Payload> | null {
  const raw = localStorage.getItem(`${OLD_PAYLOAD_PREFIX}${id}`)
  return raw ? (JSON.parse(raw) as Partial<Payload>) : null
}

export interface StoredCustomDatabase {
  definition: DatabaseDefinition
  clubs: Club[]
  players: Player[]
  competitions: Competition[]
}

/** Earlier editions of the real world base, which the bundled one has replaced. */
const isReplacedBase = (definition: DatabaseDefinition) =>
  definition.id === 'real-world-2026' && /DadosFutebol|Completo$/.test(definition.name)

export function listCustomDatabaseDefinitions(): DatabaseDefinition[] {
  try {
    const raw = localStorage.getItem(CUSTOM_DB_INDEX_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return (parsed as DatabaseDefinition[]).filter((definition) => !isReplacedBase(definition))
  } catch {
    return []
  }
}

export async function getCustomDatabase(id: string): Promise<StoredCustomDatabase | null> {
  try {
    const defs = listCustomDatabaseDefinitions()
    const definition = defs.find((d) => d.id === id)
    if (!definition) return null
    const payload = (await payloadsDb.payloads.get(id)) ?? readOldPayload(id)
    if (!payload) return null
    return {
      definition,
      clubs: payload.clubs ?? [],
      players: payload.players ?? [],
      competitions: payload.competitions ?? [],
    }
  } catch {
    return null
  }
}

export async function saveCustomDatabaseFromImport(
  payload: ImportPayload,
): Promise<DatabaseDefinition | null> {
  if (!payload.database) return null
  const definition: DatabaseDefinition = payload.database
  const existing = listCustomDatabaseDefinitions().filter((d) => d.id !== definition.id)
  existing.push(definition)
  await payloadsDb.payloads.put({
    id: definition.id,
    clubs: (payload.clubs ?? []) as Club[],
    players: (payload.players ?? []) as Player[],
    competitions: payload.competitions ?? [],
  })
  localStorage.removeItem(`${OLD_PAYLOAD_PREFIX}${definition.id}`)
  // Listed only after the payload has fit in the storage
  localStorage.setItem(CUSTOM_DB_INDEX_KEY, JSON.stringify(existing))
  return definition
}
