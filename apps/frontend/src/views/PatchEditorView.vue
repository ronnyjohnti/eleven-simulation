<template>
  <div class="patch-editor-view">
    <!-- Header com título e ações rápidas -->
    <div class="header-section flex flex-wrap items-center justify-between gap-4 mb-6">
      <div>
        <h1 class="title">{{ t('patchEditor.title') }}</h1>
        <p class="subtitle">{{ t('patchEditor.subtitle') }}</p>
      </div>
      <div class="flex items-center gap-2 flex-wrap">
        <BaseButton variant="ghost" radius="control" @click="goBack">
          {{ t('patchEditor.actions.backToSaves') }}
        </BaseButton>
        <BaseButton variant="ghost" radius="control" @click="loadRealWorldPatch">
          {{ t('patchEditor.actions.loadRealWorld') }}
        </BaseButton>
        <BaseButton variant="ghost" radius="control" @click="exportJson">
          {{ t('patchEditor.actions.exportJson') }}
        </BaseButton>
        <BaseButton
          variant="primary"
          radius="control"
          :disabled="isExporting"
          @click="exportPatch"
        >
          {{ isExporting ? t('patchEditor.actions.generating') : t('patchEditor.actions.exportPatch') }}
        </BaseButton>
      </div>
    </div>

    <!-- Mensagens de status / feedback -->
    <div
      v-if="statusMessage"
      class="p-4 mb-6 rounded-lg text-sm font-medium"
      :class="statusMessage.type === 'success' ? 'bg-green-500/10 text-green-500 border border-green-500/20' : 'bg-red-500/10 text-red-500 border border-red-500/20'"
    >
      {{ statusMessage.text }}
    </div>

    <!-- Navegação por Abas -->
    <div class="tabs-bar flex items-center gap-2 border-b border-[var(--color-border)] mb-6 overflow-x-auto pb-1">
      <BaseButton
        :variant="activeTab === 'general' ? 'primary' : 'ghost'"
        radius="control"
        @click="activeTab = 'general'"
      >
        {{ t('patchEditor.tabs.general') }}
      </BaseButton>
      <BaseButton
        :variant="activeTab === 'competitions' ? 'primary' : 'ghost'"
        radius="control"
        @click="activeTab = 'competitions'"
      >
        {{ t('patchEditor.tabs.competitions') }} ({{ competitionCount }})
      </BaseButton>
      <BaseButton
        :variant="activeTab === 'clubs' ? 'primary' : 'ghost'"
        radius="control"
        @click="activeTab = 'clubs'"
      >
        {{ t('patchEditor.tabs.clubs') }} ({{ payload.clubs?.length || 0 }})
      </BaseButton>
      <BaseButton
        :variant="activeTab === 'players' ? 'primary' : 'ghost'"
        radius="control"
        @click="activeTab = 'players'"
      >
        {{ t('patchEditor.tabs.players') }} ({{ payload.players?.length || 0 }})
      </BaseButton>
      <BaseButton
        :variant="activeTab === 'graphics' ? 'primary' : 'ghost'"
        radius="control"
        @click="activeTab = 'graphics'"
      >
        {{ t('patchEditor.tabs.graphics') }} ({{ clubLogos.size + playerFaces.size }})
      </BaseButton>
    </div>

    <!-- Conteúdo da Aba Ativa -->
    <div class="tab-content">
      <EditorMetaSection
        v-if="activeTab === 'general' && payload.database"
        v-model:database="payload.database"
      />

      <EditorCompetitionsSection
        v-if="activeTab === 'competitions' && payload.database"
        v-model:database="payload.database"
        :clubs="payload.clubs ?? []"
      />

      <EditorClubsSection
        v-if="activeTab === 'clubs' && payload.clubs && payload.database"
        v-model:clubs="payload.clubs"
        :leagues="payload.database.leagues"
      />

      <EditorPlayersSection
        v-if="activeTab === 'players' && payload.players && payload.clubs"
        v-model:players="payload.players"
        :clubs="payload.clubs"
      />

      <EditorGraphicsSection
        v-if="activeTab === 'graphics'"
        :club-logos="clubLogos"
        :player-faces="playerFaces"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, reactive, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { getDatabaseCups, type ImportPayload } from '@eleven/database-schema'
import BaseButton from '@/components/base/BaseButton.vue'
import EditorMetaSection from '@/components/patch-editor/EditorMetaSection.vue'
import EditorCompetitionsSection from '@/components/patch-editor/EditorCompetitionsSection.vue'
import EditorClubsSection from '@/components/patch-editor/EditorClubsSection.vue'
import EditorPlayersSection from '@/components/patch-editor/EditorPlayersSection.vue'
import EditorGraphicsSection from '@/components/patch-editor/EditorGraphicsSection.vue'
import { fetchBundledDatabase } from '@/services/bundled-database'
import { createElevenPatch } from '@/services/eleven-patch'
import { errorText } from '@/utils/gameText'

const { t } = useI18n()
const router = useRouter()

const activeTab = ref<'general' | 'competitions' | 'clubs' | 'players' | 'graphics'>('general')
const isExporting = ref(false)
const statusMessage = ref<{ type: 'success' | 'error'; text: string } | null>(null)

// Gráficos em memória para empacotar
const clubLogos = reactive(new Map<string, Blob>())
const playerFaces = reactive(new Map<string, Blob>())

// Payload do patch sendo editado
const payload = reactive<ImportPayload>({
  version: '1.0.0',
  database: {
    id: 'patch-custom-' + Date.now(),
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
})

const competitionCount = computed(
  () => (payload.database?.leagues.length ?? 0) + (payload.database?.cups?.length ?? 0),
)

onMounted(() => {
  // Inicialização padrão
})

function goBack() {
  router.push({ name: 'saves' })
}

async function loadRealWorldPatch() {
  try {
    statusMessage.value = null
    // A copy, because the editor changes it
    const data = structuredClone(await fetchBundledDatabase())

    payload.version = data.version
    if (data.database) {
      payload.database = { ...data.database, cups: getDatabaseCups(data.database) }
    }
    payload.clubs = data.clubs || []
    payload.players = data.players || []
    payload.competitions = data.competitions || []

    statusMessage.value = {
      type: 'success',
      text: t('patchEditor.fields.realWorldLoaded', {
        clubs: payload.clubs.length,
        players: payload.players.length,
      }),
    }
  } catch (err: unknown) {
    statusMessage.value = {
      type: 'error',
      text: errorText(err),
    }
  }
}

function exportJson() {
  try {
    // Sincroniza clubIds das ligas
    if (payload.database?.leagues && payload.clubs) {
      for (const lg of payload.database.leagues) {
        lg.clubIds = payload.clubs
          .filter((c) => c.competitionId === lg.id)
          .map((c) => c.id)
      }
    }

    const jsonStr = JSON.stringify(payload, null, 2)
    const blob = new Blob([jsonStr], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${payload.database?.id || 'patch'}.json`
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)

    statusMessage.value = {
      type: 'success',
      text: t('patchEditor.actions.success'),
    }
  } catch (err: unknown) {
    statusMessage.value = {
      type: 'error',
      text: errorText(err),
    }
  }
}

async function exportPatch() {
  try {
    isExporting.value = true
    statusMessage.value = null

    // Sincroniza clubIds das ligas
    if (payload.database?.leagues && payload.clubs) {
      for (const lg of payload.database.leagues) {
        lg.clubIds = payload.clubs
          .filter((c) => c.competitionId === lg.id)
          .map((c) => c.id)
      }
    }

    const zipBlob = await createElevenPatch({
      meta: {
        version: payload.version,
        name: payload.database?.name || t('patchEditor.fields.newPatch'),
        ...(payload.database?.description ? { description: payload.database.description } : {}),
        createdAt: new Date().toISOString(),
      },
      database: payload,
      clubLogos,
      playerFaces,
    })

    const url = URL.createObjectURL(zipBlob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${payload.database?.id || 'patch'}.elevenpatch`
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)

    statusMessage.value = {
      type: 'success',
      text: `${t('patchEditor.actions.success')} (${t('patchEditor.fields.exported', { clubs: clubLogos.size, faces: playerFaces.size })})`,
    }
  } catch (err: unknown) {
    statusMessage.value = {
      type: 'error',
      text: errorText(err),
    }
  } finally {
    isExporting.value = false
  }
}
</script>

<style scoped>
.patch-editor-view {
  max-width: 1200px;
  margin: 0 auto;
  padding: 1.5rem;
}
.title {
  font-family: var(--font-display);
  font-size: 24px;
  font-weight: 700;
  color: var(--color-text);
  margin-bottom: 4px;
}
.subtitle {
  font-size: 13px;
  color: var(--color-text-secondary);
}
</style>
