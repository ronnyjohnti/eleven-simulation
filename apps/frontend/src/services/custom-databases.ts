import type { Club, Competition, Player } from '@eleven/shared-types'
import type { DatabaseDefinition, ImportPayload } from '@eleven/database-schema'

const CUSTOM_DB_INDEX_KEY = 'eleven:custom-databases:index'
const CUSTOM_DB_PAYLOAD_PREFIX = 'eleven:custom-databases:payload:'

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

export function getCustomDatabase(id: string): StoredCustomDatabase | null {
  try {
    const defs = listCustomDatabaseDefinitions()
    const definition = defs.find((d) => d.id === id)
    if (!definition) return null
    const raw = localStorage.getItem(`${CUSTOM_DB_PAYLOAD_PREFIX}${id}`)
    if (!raw) return null
    const payload = JSON.parse(raw) as Partial<StoredCustomDatabase>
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

export function saveCustomDatabaseFromImport(payload: ImportPayload): DatabaseDefinition | null {
  if (!payload.database) return null
  const definition: DatabaseDefinition = payload.database
  const existing = listCustomDatabaseDefinitions().filter((d) => d.id !== definition.id)
  existing.push(definition)
  localStorage.setItem(
    `${CUSTOM_DB_PAYLOAD_PREFIX}${definition.id}`,
    JSON.stringify({
      clubs: payload.clubs ?? [],
      players: payload.players ?? [],
      competitions: payload.competitions ?? [],
    }),
  )
  // Listed only after the payload has fit in the storage
  localStorage.setItem(CUSTOM_DB_INDEX_KEY, JSON.stringify(existing))
  return definition
}
