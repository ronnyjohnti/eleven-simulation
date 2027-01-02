<template>
  <SectionPanel v-if="inCareer" :title="t('settings.data.save')" icon="save">
    <p class="text-xs text-on-surface-variant">{{ t('settings.data.exportSaveDesc') }}</p>
    <FactList v-if="facts.length > 0" :facts="facts" />
    <div class="flex flex-wrap gap-2">
      <BaseButton :disabled="isExporting || !save" @click="isNaming = true">
        {{ t('saves.export') }}
      </BaseButton>
      <RouterLink :to="{ name: 'saves' }">
        <BaseButton variant="ghost">{{ t('settings.data.manageSaves') }}</BaseButton>
      </RouterLink>
    </div>
    <p
      v-if="exportMessage"
      class="text-sm"
      :class="exportMessage.type === 'success' ? 'text-primary' : 'text-error'"
      role="status"
    >
      {{ exportMessage.text }}
    </p>
  </SectionPanel>

  <SectionPanel :title="t('settings.data.title')" icon="database">
    <p class="text-xs text-on-surface-variant">{{ t(inCareer ? 'settings.data.importDatabaseDesc' : 'settings.data.importForNewCareers') }}</p>
    <FileDrop
      :label="t('settings.data.dropFile')"
      accept=".json,.elevenpatch,.zip"
      @select="requestImport(() => importFile($event))"
    >
      <template v-if="progress" #default>
        <span>{{ t(`settings.data.progress.${progress.status}`) }}</span>
        <MeterBar class="w-full" :value="progress.processed" :max="progress.total" />
      </template>
    </FileDrop>
    <div class="flex flex-wrap gap-2">
      <BaseButton
        v-if="inCareer"
        variant="ghost"
        :disabled="progress !== null"
        @click="requestImport(importBundled)"
      >
        {{ t('settings.data.importBundled') }}
      </BaseButton>
      <RouterLink :to="{ name: 'patch-editor' }">
        <BaseButton variant="ghost">{{ t('patchEditor.title') }}</BaseButton>
      </RouterLink>
    </div>
    <p
      v-if="message"
      class="text-sm"
      :class="message.type === 'success' ? 'text-primary' : 'text-error'"
      role="status"
    >
      {{ message.text }}
    </p>
  </SectionPanel>

  <ExportCareerDialog
    v-if="isNaming && save"
    :save="save"
    :busy="isExporting"
    @confirm="exportCareer"
    @close="isNaming = false"
  />

  <ConfirmDialog
    v-if="importing"
    :title="t('settings.data.importConfirm.title')"
    :message="t('settings.data.importConfirm.message')"
    :confirm-label="t('settings.data.importConfirm.confirm')"
    @confirm="startImport(importing)"
    @cancel="importing = null"
  />
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'
import ConfirmDialog from '@/components/app/ConfirmDialog.vue'
import FileDrop from '@/components/app/FileDrop.vue'
import MeterBar from '@/components/app/MeterBar.vue'
import SectionPanel from '@/components/app/SectionPanel.vue'
import BaseButton from '@/components/base/BaseButton.vue'
import FactList from '@/components/finances/FactList.vue'
import ExportCareerDialog from '@/components/start/ExportCareerDialog.vue'
import { useSaveFile } from '@/composables/useSaveFile'
import { fetchBundledDatabase } from '@/services/bundled-database'
import { importDatabase, requireDefinition, type ImportProgress } from '@/services/database-importer'
import { installElevenPatch, readElevenPatch } from '@/services/eleven-patch'
import { useSaveStore } from '@/stores/useSaveStore'
import { errorText, formatGameDate } from '@/utils/gameText'

const props = defineProps<{ inCareer: boolean }>()

const { t } = useI18n()
const saveStore = useSaveStore()
const { isBusy: isExporting, message: exportMessage, exportSave } = useSaveFile()

const progress = ref<ImportProgress | null>(null)
const message = ref<{ type: 'success' | 'error'; text: string } | null>(null)
/** The import waiting for the manager to confirm that the open career may change. */
const importing = ref<(() => Promise<string>) | null>(null)

/** The manager is choosing the name of the exported career. */
const isNaming = ref(false)
const save = computed(() => saveStore.currentSave)
const facts = computed(() =>
  save.value
    ? [
        { label: t('settings.data.saveName'), value: save.value.name },
        { label: t('settings.data.saveClub'), value: saveStore.playerClub?.name ?? '—' },
        { label: t('settings.data.saveDate'), value: formatGameDate(save.value.currentDate) },
      ]
    : [],
)

async function exportCareer(name: string) {
  if (save.value) await exportSave(save.value.id, name)
  isNaming.value = false
}

function requestImport(task: () => Promise<string>) {
  if (props.inCareer) importing.value = task
  else void startImport(task)
}

async function importJson(content: string): Promise<string> {
  await importDatabase(content, props.inCareer, (current) => (progress.value = current))
  return t('settings.data.importSuccess')
}

async function importBundled(): Promise<string> {
  return importJson(JSON.stringify(await fetchBundledDatabase()))
}

async function importFile(file: File): Promise<string> {
  if (!/\.(elevenpatch|zip)$/i.test(file.name)) return importJson(await file.text())
  const patch = await readElevenPatch(file, (percent) => {
    progress.value = { status: 'parsing', processed: percent, total: 100 }
  })
  if (!props.inCareer) requireDefinition(patch.database)
  const { clubsImported, facesImported } = await installElevenPatch(patch, (processed, total) => {
    progress.value = { status: 'importing', processed, total }
  })
  const installed = t('settings.patchInstalled', { clubs: clubsImported, faces: facesImported })
  return `${t('settings.data.importSuccess')} (${installed})`
}

async function startImport(task: () => Promise<string>) {
  importing.value = null
  message.value = null
  progress.value = { status: 'parsing', processed: 0, total: 1 }
  try {
    message.value = { type: 'success', text: await task() }
  } catch (cause) {
    message.value = {
      type: 'error',
      text: t('settings.data.importError', { error: errorText(cause) }),
    }
  } finally {
    progress.value = null
  }
}
</script>
