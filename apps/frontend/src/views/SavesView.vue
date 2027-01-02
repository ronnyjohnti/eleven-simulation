<template>
  <PageShell>
    <h1 class="sr-only">{{ t('start.title') }}</h1>
    <ContinueCard v-if="latest" :save="latest" :busy="openingId !== null" @continue="open(latest)" />
    <PitchBanner v-else>
      <h2 class="font-headline-lg text-2xl lg:text-4xl tracking-tight">{{ t('start.welcome') }}</h2>
      <p class="mt-2 text-sm opacity-90 max-w-[60ch]">{{ t('start.welcomeText') }}</p>
      <RouterLink
        :to="{ name: 'new-save' }"
        class="mt-5 inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-on-primary text-primary font-semibold transition-opacity hover:opacity-90"
      >
        <span class="material-symbols-outlined text-[22px]">play_arrow</span>
        {{ t('start.firstCareer') }}
      </RouterLink>
    </PitchBanner>

    <p
      v-if="notice"
      class="text-sm"
      :class="notice.type === 'success' ? 'text-primary' : 'text-error'"
      role="status"
    >
      {{ notice.text }}
    </p>

    <nav class="grid gap-3 sm:grid-cols-2" :class="latest ? 'lg:grid-cols-4' : 'lg:grid-cols-3'" :aria-label="t('start.title')">
      <MenuCard
        v-if="latest"
        icon="add_circle"
        :title="t('saves.new')"
        :description="t('start.newCareerDesc')"
        :to="{ name: 'new-save' }"
      />
      <MenuCard
        icon="upload_file"
        :title="isBusy ? t('saves.file.working') : t('saves.file.import')"
        :description="t('start.importDesc')"
        :disabled="isBusy"
        @click="fileInput?.click()"
      />
      <MenuCard
        icon="settings"
        :title="t('settings.title')"
        :description="t('start.settingsDesc')"
        :to="{ name: 'app-settings' }"
      />
      <MenuCard
        icon="build"
        :title="t('patchEditor.title')"
        :description="t('start.patchEditorDesc')"
        :to="{ name: 'patch-editor' }"
      />
    </nav>
    <input
      ref="fileInput"
      type="file"
      class="hidden"
      :accept="SAVE_FILE_EXTENSION"
      :aria-label="t('saves.file.import')"
      @change="handleImport"
    />

    <section v-if="careers.length > 0" class="flex flex-col gap-3">
      <h2 class="font-headline-sm text-base text-on-surface">
        {{ t('start.careers', { n: careers.length }) }}
      </h2>
      <CareerRow
        v-for="save in careers"
        :key="save.id"
        :save="save"
        :busy="isBusy || openingId !== null"
        @open="open(save)"
        @export="exporting = save"
        @remove="removing = save"
      />
    </section>

    <ConfirmDialog
      v-if="removing"
      :title="t('start.deleteTitle', { name: removing.name })"
      :message="t('saves.deleteConfirm')"
      :confirm-label="t('saves.delete')"
      :busy="isRemoving"
      @confirm="remove(removing)"
      @cancel="removing = null"
    />

    <ExportCareerDialog
      v-if="exporting"
      :save="exporting"
      :busy="isBusy"
      @confirm="exportCareer(exporting, $event)"
      @close="exporting = null"
    />

    <UpdateCareerDialog
      v-if="updating"
      :save="updating"
      :busy="openingId !== null"
      @confirm="open(updating, true)"
      @cancel="updating = null"
    />
  </PageShell>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { RouterLink, useRouter } from 'vue-router'
import type { Save } from '@eleven/shared-types'
import ConfirmDialog from '@/components/app/ConfirmDialog.vue'
import PageShell from '@/components/base/PageShell.vue'
import CareerRow from '@/components/start/CareerRow.vue'
import ContinueCard from '@/components/start/ContinueCard.vue'
import ExportCareerDialog from '@/components/start/ExportCareerDialog.vue'
import MenuCard from '@/components/start/MenuCard.vue'
import PitchBanner from '@/components/start/PitchBanner.vue'
import UpdateCareerDialog from '@/components/start/UpdateCareerDialog.vue'
import { useSaveFile } from '@/composables/useSaveFile'
import { SAVE_FILE_EXTENSION } from '@/services/save-file'
import { useSaveStore } from '@/stores/useSaveStore'
import { byLastPlayed } from '@/utils/careers'
import { errorText } from '@/utils/gameText'

const { t } = useI18n()
const router = useRouter()
const saveStore = useSaveStore()
const { isBusy, message, exportSave, importSave } = useSaveFile()

const fileInput = ref<HTMLInputElement | null>(null)
const openingId = ref<string | null>(null)
const removing = ref<Save | null>(null)
const isRemoving = ref(false)
const exporting = ref<Save | null>(null)
/** Career that waits for the manager to agree with its conversion. */
const updating = ref<Save | null>(null)
const failure = ref('')

const careers = computed(() => byLastPlayed(saveStore.saves))
const latest = computed(() => careers.value[0])
const notice = computed(() =>
  failure.value ? { type: 'error' as const, text: failure.value } : message.value,
)

onMounted(() => saveStore.listSaves())

async function handleImport(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = '' // allows picking the same file again
  failure.value = ''
  if (file) await importSave(file)
}

async function open(save: Save, canConvert = false) {
  if (openingId.value) return
  openingId.value = save.id
  failure.value = ''
  try {
    if (!canConvert && (await saveStore.needsConversion(save.id))) {
      updating.value = save
      return
    }
    await saveStore.loadSave(save.id)
    await router.push({ name: 'home' })
  } catch (cause) {
    updating.value = null
    failure.value = t('start.openError', { error: errorText(cause) })
  } finally {
    openingId.value = null
  }
}

async function exportCareer(save: Save, name: string) {
  failure.value = ''
  await exportSave(save.id, name)
  exporting.value = null
}

async function remove(save: Save) {
  isRemoving.value = true
  failure.value = ''
  try {
    await saveStore.deleteSave(save.id)
  } catch (cause) {
    failure.value = t('saves.file.failed', { message: errorText(cause) })
  } finally {
    isRemoving.value = false
    removing.value = null
  }
}
</script>
