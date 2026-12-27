<template>
  <PageShell>
    <div v-if="loading" class="muted center">{{ t('common.loading') }}</div>
    <div v-else-if="!club" class="muted center">{{ t('common.empty') }}</div>
    <div v-else class="club-view">
      <header class="club-header">
        <ClubCrest
          :club="club"
          :club-id="club.id"
          :size="64"
        />
        <div class="club-info">
          <h1 class="club-name">{{ club.name }}</h1>
          <p class="club-meta">
            {{ club.stadium.name }} ({{ t('clubView.seats', { seats: club.stadium.capacity.toLocaleString(locale) }) }}) •
            {{ t('clubView.reputation', { value: club.reputation }) }}
          </p>
          <div class="finances-summary">
            <span>{{ t('clubView.budget', { value: formatCurrency(club.finances.transferBudget) }) }}</span>
            <span>{{ t('clubView.weeklyWage', { value: formatCurrency(club.finances.weeklyWage) }) }}</span>
            <span>{{ t('clubView.academy', { level: club.youthAcademy.level }) }}</span>
          </div>
        </div>
      </header>

      <!-- Trophy room -->
      <section class="trophies-section">
        <h2>🏆 {{ t('clubView.trophies', { count: club.trophies?.length ?? 0 }) }}</h2>
        <div v-if="!club.trophies || club.trophies.length === 0" class="muted empty-trophies">
          {{ t('clubView.noTrophies') }}
        </div>
        <div v-else class="trophies-grid">
          <div v-for="trophy in club.trophies" :key="trophy.id" class="trophy-card">
            <span class="trophy-icon">🏆</span>
            <div class="trophy-details">
              <strong class="trophy-title">{{ trophy.name }}</strong>
              <span class="trophy-year">{{ trophy.year }}</span>
            </div>
          </div>
        </div>
      </section>

      <section class="squad-section">
        <h2>{{ t('clubView.squad', { count: clubPlayers.length }, clubPlayers.length) }}</h2>
        <div class="card-grid">
          <article
            v-for="p in clubPlayers"
            :key="p.id"
            class="player-card"
            @click="goToPlayer(p.id)"
          >
            <PlayerPhoto :player-id="p.id" :name="p.name" :size="54" />
            <h3 class="name">{{ p.name }}</h3>
            <span class="pos">{{ playerSummary(p) }}</span>
            <span class="value">{{ formatCurrency(p.value) }}</span>
          </article>
        </div>
      </section>
    </div>
  </PageShell>
</template>

<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { Club, Player } from '@eleven/shared-types'
import clubsRepo from '@/db/repositories/clubsRepo'
import playersRepo from '@/db/repositories/playersRepo'
import { calculatePlayerOverall, primaryPosition } from '@/utils/playerPositions'
import PageShell from '@/components/base/PageShell.vue'
import ClubCrest from '@/components/app/ClubCrest.vue'
import PlayerPhoto from '@/components/app/PlayerPhoto.vue'

const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()

const club = ref<Club | null>(null)
const clubPlayers = ref<Player[]>([])
const loading = ref(true)

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 0,
  }).format(value)
}

function playerPosition(player: Player): string {
  return primaryPosition(player) ?? '—'
}

function playerOverall(player: Player): number {
  return calculatePlayerOverall(player)
}

function playerSummary(player: Player): string {
  return t('clubView.playerSummary', {
    position: playerPosition(player),
    overall: playerOverall(player),
    age: player.age,
  })
}

function goToPlayer(playerId: string): void {
  router.push({ name: 'player', params: { id: playerId } })
}

onMounted(async () => {
  const clubId = route.params.id as string
  try {
    const loadedClub = await clubsRepo.getById(clubId)
    club.value = loadedClub ?? null
    if (loadedClub) {
      const allPlayers = await playersRepo.getAll()
      clubPlayers.value = allPlayers
        .filter((p) => p.clubId === loadedClub.id)
        .sort((a, b) => calculatePlayerOverall(b) - calculatePlayerOverall(a))
    }
  } finally {
    loading.value = false
  }
})
</script>

<style scoped>
.club-view {
  display: grid;
  gap: var(--spacing-md);
}
.club-header {
  display: flex;
  align-items: center;
  gap: var(--spacing-md);
  padding: var(--spacing-md);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
}
.club-info {
  display: grid;
  gap: 4px;
}
.club-name {
  margin: 0;
  font-family: var(--font-display);
  font-size: 22px;
  color: var(--color-text);
}
.club-meta {
  margin: 0;
  color: var(--color-text-secondary);
  font-size: 13px;
}
.finances-summary {
  display: flex;
  flex-wrap: wrap;
  gap: var(--spacing-sm);
  margin-top: 6px;
  font-size: 12px;
  color: var(--color-text);
}
.finances-summary span {
  padding: 4px 8px;
  border-radius: 4px;
  background: var(--color-bg);
  border: 1px solid var(--color-border);
}
.trophies-section {
  display: grid;
  gap: var(--spacing-sm);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  padding: var(--card-padding);
}
.trophies-section h2 {
  margin: 0;
  font-size: 16px;
  color: var(--color-text);
}
.empty-trophies {
  font-size: 13px;
  color: var(--color-text-secondary);
}
.trophies-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: var(--spacing-sm);
}
.trophy-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 14px;
  background: rgba(255, 255, 255, 0.02);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-control);
}
.trophy-icon {
  font-size: 24px;
}
.trophy-details {
  display: grid;
  gap: 2px;
}
.trophy-title {
  font-size: 13px;
  color: var(--color-text);
}
.trophy-year {
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--color-primary);
  font-weight: 600;
}
.squad-section {
  display: grid;
  gap: var(--spacing-sm);
}
.squad-section h2 {
  margin: 0;
  font-size: 16px;
  color: var(--color-text);
}
.card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: var(--spacing-sm);
}
.player-card {
  display: grid;
  justify-items: center;
  gap: 6px;
  padding: var(--spacing-sm);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  cursor: pointer;
  transition: transform 0.15s ease, border-color 0.15s ease;
}
.player-card:hover {
  transform: translateY(-2px);
  border-color: var(--color-primary);
}
.name {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--color-text);
  text-align: center;
}
.pos {
  font-size: 11px;
  color: var(--color-text-secondary);
}
.value {
  font-family: var(--font-mono);
  font-size: 12px;
  font-weight: 600;
  color: var(--color-primary);
}
.center {
  text-align: center;
  padding: 48px 0;
}
</style>
