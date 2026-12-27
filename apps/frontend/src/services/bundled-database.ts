import type { Club, Player } from '@eleven/shared-types'
import type { DatabaseDefinition, ImportPayload } from '@eleven/database-schema'
import { getCustomDatabase, type StoredCustomDatabase } from './custom-databases'

const BUNDLED_DATABASE_URL = '/databases/eleven-real-world-2026.json'
export const BUNDLED_DATABASE_ID = 'real-world-2026'

let request: Promise<ImportPayload> | null = null

/** The real world base that comes with the game, and with which careers start by default. */
export function fetchBundledDatabase(): Promise<ImportPayload> {
  request ??= fetch(BUNDLED_DATABASE_URL)
    .then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      return response.json() as Promise<ImportPayload>
    })
    .catch((cause: unknown) => {
      request = null // The next attempt asks again
      throw cause
    })
  return request
}

/** What somebody imported takes the place of the bundled base of the same id. */
export async function findDatabase(id: string): Promise<StoredCustomDatabase | null> {
  const custom = await getCustomDatabase(id)
  if (custom || id !== BUNDLED_DATABASE_ID) return custom
  const payload = await fetchBundledDatabase()
  return {
    definition: payload.database as DatabaseDefinition,
    clubs: (payload.clubs ?? []) as Club[],
    players: (payload.players ?? []) as Player[],
    competitions: payload.competitions ?? [],
  }
}
