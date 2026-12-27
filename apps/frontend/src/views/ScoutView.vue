<template>
  <PageShell>
    <div class="head">
      <h1 class="page-title">{{ t('scout.title') }}</h1>
      <BaseButton variant="accent" radius="control" @click="openPicker">{{
        t('scout.newReport')
      }}</BaseButton>
    </div>

    <div v-if="scoutStore.isLoading" class="muted center">{{ t('common.loading') }}</div>

    <div v-else-if="scoutStore.reports.length === 0" class="empty">
      <p class="muted">{{ t('common.empty') }}</p>
    </div>

    <div v-else class="reports">
      <article v-for="r in scoutStore.reports" :key="r.playerId" class="report-card">
        <PlayerPhoto :player-id="r.playerId" :name="r.player?.name ?? '?'" :size="48" />
        <div class="stack grow">
          <span class="name">{{ r.player?.name ?? r.playerId }}</span>
          <span class="pos">
            {{ r.player?.positions.map((p) => p.code).join(', ') }} • {{ r.player?.age }}
            {{ t('squad.columns.age') }}
          </span>
          <div class="attrs">
            <span v-for="(val, attr) in r.knownAttributes" :key="attr" class="attr">
              <span class="attr-label">{{ t(`squad.columns.${attr}`) }}</span>
              <span class="attr-val">{{ val }}</span>
            </span>
          </div>
        </div>
        <div class="side">
          <span class="side-label">{{ t('scout.ability') }}</span>
          <span class="pot">{{ r.overallEstimate[0] }}–{{ r.overallEstimate[1] }}</span>
          <span class="muted">{{ t('scout.accuracy', { value: r.accuracy }) }}</span>
          <BaseButton variant="ghost" radius="control" @click="scoutStore.removeReport(r.id)">
            {{ t('common.delete') }}
          </BaseButton>
        </div>
      </article>
    </div>

    <div v-if="showPicker" class="overlay" @click.self="showPicker = false">
      <div class="modal">
        <header class="modal-head">
          <h2>{{ t('scout.newReport') }}</h2>
          <button type="button" class="x" @click="showPicker = false">×</button>
        </header>
        <input v-model="playerQuery" type="text" :placeholder="t('common.search')" class="search" />
        <div class="picker-list">
          <div v-for="p in candidatePlayers" :key="p.id" class="picker-row">
            <div class="stack">
              <span class="name">{{ p.name }}</span>
              <span class="pos">{{ p.positions[0]?.code ?? '—' }} • {{ p.age }}</span>
            </div>
            <BaseButton variant="accent" radius="control" @click="requestPlayerReport(p)">
              {{ t('scout.newReport') }}
            </BaseButton>
          </div>
          <p v-if="candidatePlayers.length === 0" class="muted center">{{ t('common.empty') }}</p>
        </div>
      </div>
    </div>
  </PageShell>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Player } from '@eleven/shared-types'
import { useScoutStore } from '@/stores/useScoutStore'
import { useSaveStore } from '@/stores/useSaveStore'
import playersRepo from '@/db/repositories/playersRepo'
import PageShell from '@/components/base/PageShell.vue'
import BaseButton from '@/components/base/BaseButton.vue'
import PlayerPhoto from '@/components/app/PlayerPhoto.vue'

const { t } = useI18n()
const scoutStore = useScoutStore()
const saveStore = useSaveStore()
const showPicker = ref(false)
const playerQuery = ref('')
const allPlayers = ref<Player[]>([])

const candidatePlayers = computed(() => {
  const clubId = saveStore.currentSave?.playerClubId
  const q = playerQuery.value.trim().toLowerCase()
  return allPlayers.value
    .filter((player) => !player.retired && player.clubId !== clubId)
    .filter((player) => !q || player.name.toLowerCase().includes(q))
    .slice(0, 30)
})

async function openPicker() {
  if (allPlayers.value.length === 0) {
    allPlayers.value = await playersRepo.getAll()
  }
  showPicker.value = true
}

async function requestPlayerReport(player: Player) {
  await scoutStore.requestReport(player)
  showPicker.value = false
}

onMounted(() => {
  scoutStore.loadReports()
})
</script>

<style scoped>
.head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--spacing-sm);
}
.page-title {
  font-family: var(--font-display);
  font-size: 22px;
  font-weight: 500;
  color: var(--color-text);
  margin: 0;
}
.muted {
  color: var(--color-text-secondary);
  font-size: 12px;
}
.center,
.empty {
  text-align: center;
  padding: 48px 0;
}
.empty {
  border: 2px dashed var(--color-border);
  border-radius: var(--radius-card);
}
.reports {
  display: grid;
  gap: var(--spacing-sm);
}
.report-card {
  display: flex;
  align-items: center;
  gap: var(--spacing-sm);
  padding: var(--spacing-md);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  box-shadow: var(--shadow-card);
}
.stack {
  display: grid;
  gap: 2px;
}
.grow {
  flex: 1;
  min-width: 0;
}
.name {
  font-size: 13px;
  font-weight: 600;
  color: var(--color-text);
}
.pos {
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--color-text-secondary);
}
.attrs {
  display: flex;
  gap: var(--spacing-sm);
  flex-wrap: wrap;
  margin-top: 4px;
}
.attr {
  display: grid;
  justify-items: center;
}
.attr-label {
  font-family: var(--font-mono);
  font-size: 9px;
  text-transform: uppercase;
  color: var(--color-text-secondary);
}
.attr-val {
  font-weight: 700;
  font-size: 13px;
  color: var(--color-text);
}
.side {
  display: grid;
  justify-items: center;
  gap: 2px;
}
.side-label {
  font-family: var(--font-mono);
  font-size: 9px;
  text-transform: uppercase;
  color: var(--color-text-secondary);
}
.pot {
  font-family: var(--font-display);
  font-size: 18px;
  font-weight: 600;
  color: var(--color-primary);
}
.overlay {
  position: fixed;
  inset: 0;
  background: rgba(8, 12, 18, 0.55);
  display: grid;
  place-items: center;
  z-index: 40;
}
.modal {
  width: min(520px, 92vw);
  max-height: 80vh;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  padding: var(--spacing-md);
  display: grid;
  gap: 12px;
}
.modal-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.modal-head h2 {
  margin: 0;
  font-size: 16px;
}
.x {
  background: transparent;
  border: none;
  color: var(--color-text);
  font-size: 20px;
  cursor: pointer;
}
.search {
  padding: 8px 10px;
  border-radius: var(--radius-control);
  border: 1px solid var(--color-border);
  background: var(--color-bg);
  color: var(--color-text);
}
.picker-list {
  display: grid;
  gap: 8px;
  overflow-y: auto;
  max-height: 50vh;
}
.picker-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  padding: 8px 0;
  border-bottom: 1px solid var(--color-border);
}
</style>
