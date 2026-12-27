import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ImportPayload } from '@eleven/database-schema'

vi.hoisted(() => {
  const values = new Map<string, string>()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
      removeItem: (key: string) => values.delete(key),
      clear: () => values.clear(),
    },
  })
})

const base = (name: string): ImportPayload => ({
  version: '1.0.0',
  database: { id: 'real-world-2026', name, startDate: '2026-01-04T00:00:00.000Z', leagues: [] },
})

describe('bundled database', () => {
  beforeEach(async () => {
    vi.resetModules()
    localStorage.clear()
    await Dexie.delete('ElevenSimulation__CustomDatabases')
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify(base('Bundled')))),
    )
  })

  const load = async () => ({
    ...(await import('./bundled-database')),
    ...(await import('./custom-databases')),
  })

  it('is used in place of the earlier editions that were imported', async () => {
    const { findDatabase, saveCustomDatabaseFromImport } = await load()
    await saveCustomDatabaseFromImport(base('Mundo Real 2026 (DadosFutebol + FM + OpenFootball)'))
    expect((await findDatabase('real-world-2026'))?.definition.name).toBe('Bundled')
    await saveCustomDatabaseFromImport(base('Mundo Real 2026 Completo'))
    expect((await findDatabase('real-world-2026'))?.definition.name).toBe('Bundled')
  })

  it('gives way to an edited base of the same id', async () => {
    const { findDatabase, saveCustomDatabaseFromImport } = await load()
    await saveCustomDatabaseFromImport(base('Mine'))
    expect((await findDatabase('real-world-2026'))?.definition.name).toBe('Mine')
    expect(fetch).not.toHaveBeenCalled()
  })

  it('still reads a base imported when they were kept in local storage', async () => {
    const { getCustomDatabase, saveCustomDatabaseFromImport } = await load()
    const key = 'eleven:custom-databases:payload:real-world-2026'
    localStorage.setItem('eleven:custom-databases:index', JSON.stringify([base('Old').database]))
    localStorage.setItem(key, JSON.stringify({ clubs: [{ id: 'old' }] }))
    expect((await getCustomDatabase('real-world-2026'))?.clubs).toEqual([{ id: 'old' }])
    await saveCustomDatabaseFromImport(base('New'))
    expect((await getCustomDatabase('real-world-2026'))?.clubs).toEqual([])
    expect(localStorage.getItem(key)).toBeNull()
  })

  it('asks again after a failed download, and knows no other base', async () => {
    const { findDatabase } = await load()
    vi.mocked(fetch).mockRejectedValueOnce(new Error('offline'))
    await expect(findDatabase('real-world-2026')).rejects.toThrow('offline')
    expect((await findDatabase('real-world-2026'))?.definition.name).toBe('Bundled')
    expect(await findDatabase('other')).toBeNull()
  })
})
