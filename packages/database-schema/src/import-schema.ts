import type { Player, Club, Competition } from '@eleven/shared-types'
import type { DatabaseDefinition } from './seeds/databases'

export interface ImportPayload {
  version: string
  database?: DatabaseDefinition
  clubs?: Club[]
  players?: Player[]
  competitions?: Competition[]
}

export interface ImportResult {
  success: boolean
  imported: {
    clubs: number
    players: number
    competitions: number
  }
  errors?: string[]
}

/**
 * Validate that a JSON payload matches ImportPayload shape (shallow).
 */
export function isImportPayload(value: unknown): value is ImportPayload {
  if (typeof value !== 'object' || value === null) return false
  const obj = value as Record<string, unknown>
  return typeof obj['version'] === 'string'
}
