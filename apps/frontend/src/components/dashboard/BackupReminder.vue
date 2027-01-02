<template>
  <div
    v-if="save && (isDue || message)"
    class="flex flex-wrap items-center gap-3 px-4 py-3 rounded-xl border border-outline-variant/20 bg-surface-container-low text-sm text-on-surface"
    role="status"
  >
    <span class="material-symbols-outlined text-[22px] text-secondary">save</span>
    <p class="flex-1 min-w-[220px]" :class="{ 'text-error': message?.type === 'error' }">
      {{ message?.text ?? t('backup.reminder') }}
    </p>
    <template v-if="isDue">
      <RowButton icon="download" tone="primary" :disabled="isBusy" @click="isNaming = true">
        {{ t(isBusy ? 'saves.file.working' : 'backup.export') }}
      </RowButton>
      <RowButton icon="schedule" :disabled="isBusy" @click="postpone">
        {{ t('backup.later') }}
      </RowButton>
    </template>
  </div>
  <ExportCareerDialog
    v-if="isNaming && save"
    :save="save"
    :busy="isBusy"
    @confirm="exportCareer"
    @close="isNaming = false"
  />
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import RowButton from '@/components/app/RowButton.vue'
import ExportCareerDialog from '@/components/start/ExportCareerDialog.vue'
import { useSaveFile } from '@/composables/useSaveFile'
import { useSaveStore } from '@/stores/useSaveStore'
import { needsBackup, postponedBackupReminder } from '@/utils/backup'

const { t } = useI18n()
const saveStore = useSaveStore()
const { isBusy, message, exportSave } = useSaveFile()

/** The manager is choosing the name of the exported career. */
const isNaming = ref(false)
const save = computed(() => saveStore.currentSave)
const isDue = computed(() => save.value !== null && needsBackup(save.value))

async function exportCareer(name: string) {
  if (save.value) await exportSave(save.value.id, name)
  isNaming.value = false
}

async function postpone() {
  if (!save.value) return
  await saveStore.setBackupReminder(save.value.id, postponedBackupReminder(save.value.currentDate))
}
</script>
