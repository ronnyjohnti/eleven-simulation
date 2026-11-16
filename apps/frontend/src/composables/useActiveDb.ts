import { ref, shallowRef, type ShallowRef } from 'vue'
import Dexie from 'dexie'
import { createDb } from '@/db/index'
import type { SaveDatabase } from '@/db/saveDatabase'

const STORAGE_KEY = 'eleven:activeSaveId'

const activeSaveId = ref<string | null>(localStorage.getItem(STORAGE_KEY))
const activeDb = shallowRef<SaveDatabase | null>(null)
let currentDbName: string | null = null

function openDbForSave(saveId: string): SaveDatabase {
  const dbName = `ElevenSimulation__${saveId}`
  if (activeDb.value && currentDbName === dbName) {
    return activeDb.value
  }
  if (activeDb.value) {
    try {
      activeDb.value.close()
    } catch {
      // ignore
    }
  }
  const db = createDb(saveId) as SaveDatabase
  activeDb.value = db
  currentDbName = dbName
  return db
}

// initialize if storage has value
if (activeSaveId.value) {
  try {
    openDbForSave(activeSaveId.value)
  } catch {
    // ignore init errors (e.g., in tests)
  }
}

export function useActiveDb<T = SaveDatabase>() {
  function setActiveSaveId(saveId: string | null): void {
    if (saveId === null) {
      activeSaveId.value = null
      localStorage.removeItem(STORAGE_KEY)
      if (activeDb.value) {
        try {
          activeDb.value.close()
        } catch {
          // ignore
        }
        activeDb.value = null
        currentDbName = null
      }
      return
    }
    activeSaveId.value = saveId
    localStorage.setItem(STORAGE_KEY, saveId)
    openDbForSave(saveId)
  }

  return {
    activeDb: activeDb as unknown as ShallowRef<T | null>,
    activeSaveId,
    setActiveSaveId,
  }
}

// test helper
export function __resetActiveDbForTests(): void {
  activeSaveId.value = null
  activeDb.value = null
  currentDbName = null
  localStorage.removeItem(STORAGE_KEY)
}
