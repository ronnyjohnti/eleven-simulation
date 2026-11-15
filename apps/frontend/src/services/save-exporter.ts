import { useSaveStore } from '@/stores/useSaveStore'
import { useActiveDb } from '@/composables/useActiveDb'

export async function exportActiveSave(): Promise<void> {
  const saveStore = useSaveStore()
  const { activeDb } = useActiveDb()
  const save = saveStore.currentSave
  if (!save) throw new Error('No active save')
  const db = activeDb.value
  let payload: unknown = save
  if (db) {
    // collect minimal world snapshot for export (stub)
    const clubs = await (db as unknown as { clubs: { toArray: () => Promise<unknown[]> } }).clubs.toArray().catch(() => [])
    const players = await (db as unknown as { players: { toArray: () => Promise<unknown[]> } }).players.toArray().catch(() => [])
    payload = { save, clubs, players, version: save.version }
  }
  const json = JSON.stringify(payload, null, 2)
  const blob = new Blob([json], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${save.name.replace(/\s+/g, '_')}-${save.id}.json`
  a.click()
  URL.revokeObjectURL(url)
}
