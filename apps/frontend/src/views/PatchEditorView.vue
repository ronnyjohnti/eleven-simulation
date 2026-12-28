<template>
  <div class="max-w-7xl mx-auto p-4 md:p-6 flex flex-col gap-5">
    <PageHeader :title="t('patchEditor.title')" :subtitle="payload.database?.name ?? ''">
      <template #action>
        <BaseButton variant="ghost" @click="router.push({ name: 'saves' })">
          {{ t('patchEditor.actions.backToSaves') }}
        </BaseButton>
        <BaseButton variant="ghost" :disabled="isBusy" @click="isOpening = true">
          {{ t('patchEditor.open.title') }}
        </BaseButton>
        <BaseButton
          variant="ghost"
          :disabled="isBusy"
          :title="t('patchEditor.actions.exportJsonHint')"
          @click="exportJson"
        >
          {{ t('patchEditor.actions.exportJson') }}
        </BaseButton>
        <BaseButton :disabled="isBusy" @click="exportPatch">
          {{ t('patchEditor.actions.exportPatch') }}
        </BaseButton>
      </template>
    </PageHeader>

    <p
      v-if="progress || message"
      role="status"
      class="px-4 py-3 rounded-lg text-sm font-medium"
      :class="
        !progress && message?.type === 'error'
          ? 'bg-error/10 text-error'
          : 'bg-primary/10 text-primary'
      "
    >
      {{ progress || message?.text }}
    </p>

    <TabsNav v-model="activeTab" :tabs="tabs" />

    <!-- Another base starts from its own list, not from what was open in the last one -->
    <div v-if="payload.database" :key="openings" @change="hasChanges = true">
      <EditorMetaSection v-if="activeTab === 'general'" v-model:database="payload.database" />
      <EditorCompetitionsSection
        v-else-if="activeTab === 'competitions'"
        v-model:database="payload.database"
      />
      <EditorClubsSection v-else-if="activeTab === 'clubs'" />
      <PlayersPanel v-else-if="activeTab === 'players'" />
      <EditorVenuesSection v-else-if="activeTab === 'stadiums'" />
      <EditorCompaniesSection v-else-if="activeTab === 'companies'" />
      <EditorGraphicsSection
        v-else
        :club-logos="clubLogos"
        :player-faces="playerFaces"
        :players="payload.players"
      />
    </div>

    <OpenBaseDialog
      v-if="isOpening"
      @close="isOpening = false"
      @file="open(() => editor.openFile($event, showReading))"
      @base="open(() => ($event ? editor.openInstalled($event) : editor.openBundled()))"
    />
    <ConfirmDialog
      v-if="confirmation"
      :title="t('patchEditor.unsaved.title')"
      :message="t('patchEditor.unsaved.message')"
      :confirm-label="t('patchEditor.unsaved.confirm')"
      @cancel="confirmation(false)"
      @confirm="confirmation(true)"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { onBeforeRouteLeave, useRouter } from 'vue-router'
import BaseButton from '@/components/base/BaseButton.vue'
import ConfirmDialog from '@/components/app/ConfirmDialog.vue'
import PageHeader from '@/components/app/PageHeader.vue'
import TabsNav from '@/components/app/TabsNav.vue'
import EditorClubsSection from '@/components/patch-editor/EditorClubsSection.vue'
import EditorCompaniesSection from '@/components/patch-editor/EditorCompaniesSection.vue'
import EditorCompetitionsSection from '@/components/patch-editor/EditorCompetitionsSection.vue'
import EditorGraphicsSection from '@/components/patch-editor/EditorGraphicsSection.vue'
import EditorMetaSection from '@/components/patch-editor/EditorMetaSection.vue'
import EditorVenuesSection from '@/components/patch-editor/EditorVenuesSection.vue'
import OpenBaseDialog from '@/components/patch-editor/OpenBaseDialog.vue'
import PlayersPanel from '@/components/patch-editor/PlayersPanel.vue'
import { usePatchEditor } from '@/composables/usePatchEditor'
import { errorText } from '@/utils/gameText'

type Tab =
  | 'general'
  | 'competitions'
  | 'clubs'
  | 'players'
  | 'stadiums'
  | 'companies'
  | 'graphics'

const { t } = useI18n()
const router = useRouter()

const editor = usePatchEditor(() => ({
  version: '1.0.0',
  database: {
    id: `patch-custom-${Date.now()}`,
    name: t('patchEditor.fields.newPatch'),
    description: t('patchEditor.fields.newPatchDescription'),
    startDate: '2026-01-04T00:00:00.000Z',
    leagues: [
      {
        id: 'liga-nacional',
        name: t('patchEditor.fields.newLeague'),
        country: 'BRA',
        tier: 1,
        clubIds: [],
      },
    ],
    cups: [],
  },
  clubs: [],
  players: [],
  competitions: [],
}))
const { payload, clubLogos, playerFaces, hasChanges } = editor

const activeTab = ref<Tab>('competitions')
const isOpening = ref(false)
const openings = ref(0)
/** What a task that takes long is doing; empty when there is none. */
const progress = ref('')
const isBusy = computed(() => progress.value !== '')
const message = ref<{ type: 'success' | 'error'; text: string } | null>(null)
/** Answers whether the changes may be lost. */
const confirmation = shallowRef<((leave: boolean) => void) | null>(null)

const tabs = computed(() => {
  const { database, clubs, players } = payload
  const competitions = (database?.leagues.length ?? 0) + (database?.cups?.length ?? 0)
  const label = (tab: Tab, count: number) => `${t(`patchEditor.tabs.${tab}`)} (${count})`
  return [
    { id: 'general' as const, label: t('patchEditor.tabs.general'), icon: 'info' },
    {
      id: 'competitions' as const,
      label: label('competitions', competitions),
      icon: 'emoji_events',
    },
    { id: 'clubs' as const, label: label('clubs', clubs.length), icon: 'shield' },
    { id: 'players' as const, label: label('players', players.length), icon: 'groups' },
    {
      id: 'stadiums' as const,
      label: label('stadiums', database?.stadiums?.length ?? 0),
      icon: 'stadium',
    },
    {
      id: 'companies' as const,
      label: label('companies', database?.companies?.length ?? 0),
      icon: 'live_tv',
    },
    { id: 'graphics' as const, label: t('patchEditor.tabs.graphics'), icon: 'image' },
  ]
})

function fail(cause: unknown) {
  message.value = { type: 'error', text: errorText(cause) }
}

onMounted(() => editor.graphicSources().catch(fail))

function mayLoseChanges(): Promise<boolean> {
  if (!editor.mayBeLost()) return Promise.resolve(true)
  return new Promise((resolve) => {
    confirmation.value = (leave) => {
      confirmation.value = null
      resolve(leave)
    }
  })
}
onBeforeRouteLeave(mayLoseChanges)

const showReading = (percent: number) =>
  (progress.value = t('patchEditor.open.reading', { percent: Math.round(percent) }))

async function run(start: string, task: () => Promise<string>) {
  message.value = null
  progress.value = start
  try {
    message.value = { type: 'success', text: await task() }
  } catch (cause) {
    fail(cause)
  } finally {
    progress.value = ''
  }
}

async function open(task: () => Promise<void>) {
  isOpening.value = false
  if (!(await mayLoseChanges())) return
  await run(t('common.loading'), async () => {
    await Promise.all([task(), editor.graphicSources()])
    openings.value++
    return t('patchEditor.open.done', {
      name: payload.database?.name ?? '',
      clubs: payload.clubs.length,
      players: payload.players.length,
      images: editor.countImages(),
    })
  })
}

function download(file: Blob, extension: string) {
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = `${payload.database?.id || 'patch'}.${extension}`
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
  editor.markSaved()
}

function exportJson() {
  return run(t('patchEditor.actions.generating'), async () => {
    download(editor.toJson(), 'json')
    return t('patchEditor.actions.successJson')
  })
}

function exportPatch() {
  return run(t('patchEditor.actions.generating'), async () => {
    const { file, clubs, faces } = await editor.toPatch(
      t('patchEditor.fields.newPatch'),
      (done, total) => {
        progress.value =
          done < total
            ? t('patchEditor.actions.collecting', { done, total })
            : t('patchEditor.actions.generating')
      },
    )
    download(file, 'elevenpatch')
    return `${t('patchEditor.actions.success')} (${t('patchEditor.fields.exported', { clubs, faces })})`
  })
}
</script>
