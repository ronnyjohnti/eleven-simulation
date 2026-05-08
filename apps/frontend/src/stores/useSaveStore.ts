import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { Save } from '@eleven/shared-types'
import { savesRepo } from '../db/repositories'

export const useSaveStore = defineStore('save', () => {
  const currentSave = ref<Save | null>(null)
  const saves = ref<Save[]>([])

  async function createSave(save: Save) {
    await savesRepo.create(save)
    currentSave.value = save
    await listSaves()
  }

  async function loadSave(id: string) {
    const save = await savesRepo.getById(id)
    if (save) {
      currentSave.value = save
    }
  }

  async function listSaves() {
    saves.value = await savesRepo.getAll()
  }

  async function deleteSave(id: string) {
    await savesRepo.delete(id)
    if (currentSave.value?.id === id) {
      currentSave.value = null
    }
    await listSaves()
  }

  async function exportSave(id: string): Promise<string> {
    // Stub logic for export
    const save = await savesRepo.getById(id)
    if (!save) {
      throw new Error(`Save with id ${id} not found`)
    }
    return JSON.stringify(save)
  }

  async function importSave(json: string) {
    // Stub logic for import
    try {
      const parsedSave: Save = JSON.parse(json)
      await savesRepo.create(parsedSave)
      await listSaves()
    } catch (err) {
      console.error('Failed to import save:', err)
      throw new Error('Invalid save data', { cause: err })
    }
  }

  return {
    currentSave,
    saves,
    createSave,
    loadSave,
    listSaves,
    deleteSave,
    exportSave,
    importSave
  }
})
