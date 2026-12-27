import { LocalizedError, localized } from '@eleven/simulation-engine'
import type { ImportPayload } from '@eleven/database-schema'
import { useActiveDb } from '@/composables/useActiveDb'
import { validateWithSchema, importPayloadSchema } from '@eleven/database-schema'
import { saveCustomDatabaseFromImport } from './custom-databases'

/** Without its leagues a base cannot start a career, so there would be nothing to keep. */
export function requireDefinition(payload: Pick<ImportPayload, 'database'>): void {
  if (!payload.database) {
    throw new LocalizedError(localized('errors.databaseWithoutLeagues'), 'Database without leagues')
  }
}

export interface ImportProgress {
  status: 'parsing' | 'validating' | 'importing' | 'done'
  processed: number
  total: number
}

/** Keeps the base for new careers and, when asked to, also puts it into the open one. */
export async function importDatabase(
  jsonContent: string,
  intoCareer: boolean,
  onProgress?: (p: ImportProgress) => void,
): Promise<ImportPayload> {
  onProgress?.({ status: 'parsing', processed: 0, total: 100 })
  let parsed: unknown
  try {
    parsed = JSON.parse(jsonContent)
  } catch {
    throw new LocalizedError(localized('errors.invalidJson'), 'Invalid JSON')
  }

  onProgress?.({ status: 'validating', processed: 20, total: 100 })
  const payload = validateWithSchema(importPayloadSchema, parsed) as unknown as ImportPayload

  if (!intoCareer) requireDefinition(payload)
  if (payload.database) {
    await saveCustomDatabaseFromImport(payload)
  }

  const { activeDb } = useActiveDb()
  const db = activeDb.value
  if (db && intoCareer) {
    onProgress?.({ status: 'importing', processed: 50, total: 100 })
    const total =
      (payload.clubs?.length ?? 0) +
      (payload.players?.length ?? 0) +
      (payload.competitions?.length ?? 0)
    let processed = 0
    if (payload.clubs && payload.clubs.length > 0) {
      await (db as unknown as { clubs: { bulkPut: (x: unknown[]) => Promise<void> } }).clubs.bulkPut(
        payload.clubs,
      )
      processed += payload.clubs.length
      onProgress?.({ status: 'importing', processed, total })
    }
    if (payload.players && payload.players.length > 0) {
      const chunkSize = 100
      for (let i = 0; i < payload.players.length; i += chunkSize) {
        const chunk = payload.players.slice(i, i + chunkSize)
        await (
          db as unknown as { players: { bulkPut: (x: unknown[]) => Promise<void> } }
        ).players.bulkPut(chunk)
        processed += chunk.length
        onProgress?.({ status: 'importing', processed, total })
      }
    }
    if (payload.competitions && payload.competitions.length > 0) {
      await (
        db as unknown as { competitions: { bulkPut: (x: unknown[]) => Promise<void> } }
      ).competitions.bulkPut(payload.competitions)
      processed += payload.competitions.length
      onProgress?.({ status: 'importing', processed, total })
    }
  }

  onProgress?.({ status: 'done', processed: 100, total: 100 })
  return payload
}
