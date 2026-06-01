<template>
  <div class="player-view">
    <div
      v-if="loading"
      class="loading"
    >
      {{ t('common.loading') }}
    </div>
    <div
      v-else-if="!player"
      class="error"
    >
      {{ t('common.empty') }}
    </div>
    <div
      v-else
      class="player-content"
    >
      <header class="player-header">
        <button
          class="back-btn"
          @click="router.back()"
        >
          {{ t('common.back') }}
        </button>
        <div class="header-main">
          <h1>{{ player.name }}</h1>
          <div class="player-meta">
            <span>{{ player.age }} {{ t('squad.columns.age').toLowerCase() }}</span>
            <span class="divider">|</span>
            <span>{{ player.nationality }}</span>
            <span class="divider">|</span>
            <span
              v-for="pos in player.positions"
              :key="pos.code"
              class="position-badge"
            >
              {{ pos.code }}
            </span>
          </div>
        </div>
      </header>

      <div class="player-grid">
        <!-- Sidebar: Status & Info -->
        <aside class="player-sidebar">
          <section class="card status-card">
            <h3>{{ t('squad.columns.morale') }}</h3>
            <div class="morale-bar">
              <div
                class="bar-fill"
                :style="{ width: player.morale + '%', backgroundColor: getMoraleColor(player.morale) }"
              />
            </div>
            <span>{{ player.morale }}%</span>

            <h3>{{ t('squad.columns.fitness') }}</h3>
            <div class="fitness-bar">
              <div
                class="bar-fill"
                :style="{ width: player.fitness + '%', backgroundColor: getFitnessColor(player.fitness) }"
              />
            </div>
            <span>{{ player.fitness }}%</span>
          </section>

          <section class="card contract-card">
            <h3>{{ t('squad.contract') }}</h3>
            <p><strong>{{ t('squad.columns.salary') }}:</strong> {{ formatCurrency(player.salary) }}/sem</p>
            <p><strong>{{ t('squad.columns.value') }}:</strong> {{ formatCurrency(player.value) }}</p>
          </section>
        </aside>

        <!-- Main Content: Attributes & History -->
        <main class="player-main">
          <section class="card attributes-card">
            <h3>{{ t('squad.attributes') }}</h3>
            <div class="attributes-grid">
              <div
                v-for="(val, attr) in player.attributes"
                :key="attr"
                class="attribute-item"
              >
                <span class="attr-label">{{ t(`squad.columns.${attr}`) }}</span>
                <span
                  class="attr-value"
                  :class="getAttributeClass(val)"
                >{{ Math.round(val) }}</span>
                <div class="attr-bar-bg">
                  <div
                    class="attr-bar-fill"
                    :style="{ width: (val / 100 * 100) + '%' }"
                  />
                </div>
              </div>
            </div>
          </section>

          <section class="card history-card">
            <h3>{{ t('squad.history') }}</h3>
            <table class="history-table">
              <thead>
                <tr>
                  <th>{{ t('inbox.categories.report') }}</th>
                  <th>J</th>
                  <th>G</th>
                  <th>A</th>
                  <th>Nota</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="entry in player.history"
                  :key="entry.seasonId"
                >
                  <td>{{ entry.seasonId }}</td>
                  <td>{{ entry.appearances }}</td>
                  <td>{{ entry.goals }}</td>
                  <td>{{ entry.assists }}</td>
                  <td>{{ entry.averageRating.toFixed(2) }}</td>
                </tr>
                <tr v-if="!player.history || player.history.length === 0">
                  <td colspan="5">
                    {{ t('common.empty') }}
                  </td>
                </tr>
              </tbody>
            </table>
          </section>
        </main>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { Player } from '@eleven/shared-types'
import playersRepo from "@/db/repositories/playersRepo";

const { t } = useI18n()
const route = useRoute()
const router = useRouter()

const player = ref<Player | null>(null)
const loading = ref(true)

onMounted(async () => {
  const id = route.params.id as string
  try {
    player.value = await playersRepo.getById(id)
  } catch (e) {
    console.error(e)
  } finally {
    loading.value = false
  }
})

function getMoraleColor(value: number) {
  if (value > 80) return '#4caf50'
  if (value > 60) return '#8bc34a'
  if (value > 40) return '#ffeb3b'
  if (value > 20) return '#ff9800'
  return '#f44336'
}

function getFitnessColor(value: number) {
  if (value > 90) return '#4caf50'
  if (value > 75) return '#8bc34a'
  if (value > 50) return '#ffeb3b'
  return '#f44336'
}

function getAttributeClass(value: number) {
  if (value >= 85) return 'excellent'
  if (value >= 75) return 'good'
  if (value >= 50) return 'average'
  return 'poor'
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(value)
}
</script>

<style scoped>
.player-view {
  padding: 20px;
}
.player-header {
  display: flex;
  align-items: center;
  gap: 20px;
  margin-bottom: 30px;
}
.back-btn {
  padding: 8px 16px;
  background: #eee;
  border: none;
  border-radius: 4px;
  cursor: pointer;
}
.header-main h1 {
  margin: 0;
  font-size: 2rem;
}
.player-meta {
  color: #666;
  display: flex;
  gap: 10px;
  align-items: center;
}
.divider { color: #ccc; }
.position-badge {
  background: #333;
  color: white;
  padding: 2px 6px;
  border-radius: 3px;
  font-size: 0.8rem;
}

.player-grid {
  display: grid;
  grid-template-columns: 300px 1fr;
  gap: 20px;
}

.card {
  background: white;
  border: 1px solid #ddd;
  border-radius: 8px;
  padding: 20px;
  margin-bottom: 20px;
}

.card h3 {
  margin-top: 0;
  margin-bottom: 15px;
  font-size: 1.1rem;
  border-bottom: 1px solid #eee;
  padding-bottom: 10px;
}

.morale-bar, .fitness-bar {
  height: 10px;
  background: #eee;
  border-radius: 5px;
  margin-bottom: 5px;
  overflow: hidden;
}
.bar-fill {
  height: 100%;
  transition: width 0.3s;
}

.attributes-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: 15px;
}

.attribute-item {
  display: flex;
  flex-direction: column;
}
.attr-label {
  font-size: 0.85rem;
  color: #555;
}
.attr-value {
  font-weight: bold;
  font-size: 1.2rem;
}
.attr-value.excellent { color: #1b5e20; }
.attr-value.good { color: #2e7d32; }
.attr-value.average { color: #f9a825; }
.attr-value.poor { color: #c62828; }

.attr-bar-bg {
  height: 4px;
  background: #eee;
  border-radius: 2px;
  margin-top: 4px;
}
.attr-bar-fill {
  height: 100%;
  background: #2196f3;
}

.history-table {
  width: 100%;
  border-collapse: collapse;
}
.history-table th, .history-table td {
  padding: 10px;
  text-align: left;
  border-bottom: 1px solid #eee;
}
</style>
