import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { SaveFileError, downloadSaveFile } from '@/services/save-file'
import { useSaveStore } from '@/stores/useSaveStore'
import { nextBackupReminder } from '@/utils/backup'
import { errorText } from '@/utils/gameText'

/** Export and import of save files, with a translated message about how it went. */
export function useSaveFile() {
  const { t } = useI18n()
  const saveStore = useSaveStore()
  const isBusy = ref(false)
  const message = ref<{ type: 'success' | 'error'; text: string } | null>(null)

  async function run(task: () => Promise<string>): Promise<void> {
    if (isBusy.value) return
    isBusy.value = true
    message.value = null
    try {
      message.value = { type: 'success', text: await task() }
    } catch (error) {
      message.value = { type: 'error', text: describeError(error) }
    } finally {
      isBusy.value = false
    }
  }

  function describeError(error: unknown): string {
    if (error instanceof SaveFileError) {
      if (error.code === 'newerVersion') return t('saves.file.newerVersion')
      if (error.code === 'notFound') return t('saves.file.notFound')
      return t('saves.file.invalid')
    }
    return t('saves.file.failed', { message: errorText(error) })
  }

  /** With a name, the career takes it before the file is made. */
  const exportSave = (saveId: string, name?: string) =>
    run(async () => {
      if (name) await saveStore.renameSave(saveId, name)
      const { currentDate } = await downloadSaveFile(saveId)
      await saveStore.setBackupReminder(saveId, nextBackupReminder(currentDate))
      return t('saves.file.exported')
    })

  const importSave = (file: File) =>
    run(async () => {
      const save = await saveStore.importSave(file)
      return t('saves.file.imported', { name: save.name })
    })

  return { isBusy, message, exportSave, importSave }
}
