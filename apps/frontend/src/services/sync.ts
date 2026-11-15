import type { Save } from '@eleven/shared-types'

export type SyncStatus = 'offline' | 'synced' | 'syncing' | 'conflict'

export interface SyncResult {
  status: SyncStatus
  lastSyncAt?: string
}

/**
 * STUB: sync service for LWW strategy. Real implementation uses Laravel API.
 */
export async function syncSave(_save: Save): Promise<SyncResult> {
  void _save
  return { status: 'synced', lastSyncAt: new Date().toISOString() }
}

export function isOnline(): boolean {
  return navigator.onLine
}
