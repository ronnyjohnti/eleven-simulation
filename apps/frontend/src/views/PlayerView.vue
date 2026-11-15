<template>
  <PageShell>
    <div v-if="loading" class="muted center">{{ t('common.loading') }}</div>

    <div v-else-if="!player" class="muted center">{{ t('common.empty') }}</div>

    <div v-else class="detail">
      <aside class="id-card">
        <PlayerPhoto :player-id="player.id" :name="player.name" :size="96" />
        <h1 class="name">{{ player.name }}</h1>
        <span class="meta">
          {{ player.positions[0]?.code ?? '—' }} • {{ player.age }} {{ t('squad.columns.age') }} •
          {{ player.nationality }}
        </span>
        <div v-if="availabilityLabels.length" class="availability" role="status">
          <span v-for="label in availabilityLabels" :key="label">{{ label }}</span>
        </div>

        <div class="mini">
          <span class="label">{{ t('squad.columns.morale') }}</span>
          <div class="bar">
            <div
              class="fill"
              :style="{ width: player.morale + '%', background: moraleColor(player.morale) }"
            />
          </div>
          <span class="val">{{ player.morale }}%</span>
        </div>
        <div class="mini">
          <span class="label">{{ t('squad.columns.fitness') }}</span>
          <div class="bar">
            <div
              class="fill"
              :style="{ width: player.fitness + '%', background: moraleColor(player.fitness) }"
            />
          </div>
          <span class="val">{{ player.fitness }}%</span>
        </div>

        <p class="salary">
          {{ formatCurrency(player.salary) }}/sem • {{ formatCurrency(player.value) }}
        </p>
        <p class="salary">
          {{ t('player.contractUntil') }}: {{ player.contractUntil }}
        </p>

        <div v-if="isOwnPlayer" class="contract-actions">
          <div class="action-buttons">
            <button
              type="button"
              class="btn-primary"
              @click="openRenewForm"
            >
              {{ t('player.renewContract') }}
            </button>
            <button
              v-if="!confirmingRelease"
              type="button"
              class="btn-danger"
              @click="confirmingRelease = true"
            >
              {{ t('player.releasePlayer') }}
            </button>
          </div>

          <div v-if="confirmingRelease" class="release-confirm">
            <p class="muted">{{ t('player.releaseConfirm') }}</p>
            <div class="action-buttons">
              <button
                type="button"
                class="btn-danger"
                :disabled="actionBusy"
                @click="handleRelease"
              >
                {{ t('common.confirm') }}
              </button>
              <button
                type="button"
                class="btn-secondary"
                :disabled="actionBusy"
                @click="confirmingRelease = false"
              >
                {{ t('common.cancel') }}
              </button>
            </div>
          </div>

          <form v-if="showRenewForm" class="contract-form" @submit.prevent="handleRenew">
            <label class="field">
              <span>{{ t('transfers.salary') }}</span>
              <input v-model.number="renewSalary" type="number" min="500" step="500" required />
            </label>
            <label class="field">
              <span>{{ t('player.contractYears') }}</span>
              <select v-model.number="renewYears">
                <option :value="1">1</option>
                <option :value="2">2</option>
                <option :value="3">3</option>
                <option :value="4">4</option>
                <option :value="5">5</option>
              </select>
            </label>
            <div class="action-buttons">
              <button type="submit" class="btn-primary" :disabled="actionBusy">
                {{ t('common.confirm') }}
              </button>
              <button
                type="button"
                class="btn-secondary"
                :disabled="actionBusy"
                @click="showRenewForm = false"
              >
                {{ t('common.cancel') }}
              </button>
            </div>
          </form>

          <p v-if="feedbackMsg" class="feedback" :class="feedbackType">
            {{ feedbackMsg }}
          </p>
        </div>
      </aside>

      <section class="attrs-card">
        <h2>{{ t('squad.attributes') }}</h2>
        <div v-for="(value, key) in player.attributes" :key="key" class="attr-row">
          <span class="attr-label">{{ attrLabel(String(key)) }}</span>
          <div class="attr-bar">
            <div class="attr-fill" :style="{ width: value + '%' }" />
          </div>
          <span class="attr-val">{{ Math.round(value) }}</span>
        </div>

        <h2 class="hist-title">{{ t('squad.history') }}</h2>
        <table v-if="player.history.length > 0" class="history">
          <thead>
            <tr>
              <th>J</th>
              <th>G</th>
              <th>A</th>
              <th>Nota</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="h in player.history" :key="h.seasonId">
              <td>{{ h.appearances }}</td>
              <td>{{ h.goals }}</td>
              <td>{{ h.assists }}</td>
              <td>{{ h.averageRating.toFixed(2) }}</td>
            </tr>
          </tbody>
        </table>
        <p v-else class="muted">{{ t('common.empty') }}</p>
      </section>
    </div>
  </PageShell>
</template>

<script setup lang="ts">
import { computed, ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { Player } from '@eleven/shared-types'
import playersRepo from '@/db/repositories/playersRepo'
import { useSaveStore } from '@/stores/useSaveStore'
import { useTransferStore } from '@/stores/useTransferStore'
import PageShell from '@/components/base/PageShell.vue'
import PlayerPhoto from '@/components/app/PlayerPhoto.vue'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const saveStore = useSaveStore()
const transferStore = useTransferStore()

const player = ref<Player | null>(null)
const loading = ref(true)
const showRenewForm = ref(false)
const confirmingRelease = ref(false)
const renewSalary = ref(0)
const renewYears = ref(2)
const actionBusy = ref(false)
const feedbackMsg = ref('')
const feedbackType = ref<'success' | 'error'>('success')

const isOwnPlayer = computed(
  () => Boolean(player.value && saveStore.currentSave?.playerClubId && player.value.clubId === saveStore.currentSave.playerClubId),
)

function openRenewForm(): void {
  if (!player.value) return
  renewSalary.value = Math.max(500, Math.round(player.value.salary * 1.1))
  renewYears.value = 2
  showRenewForm.value = true
  confirmingRelease.value = false
  feedbackMsg.value = ''
}

async function handleRenew(): Promise<void> {
  if (!player.value || !saveStore.currentSave) return
  actionBusy.value = true
  feedbackMsg.value = ''
  try {
    const res = await transferStore.renewContract(
      player.value.id,
      renewSalary.value,
      renewYears.value,
      saveStore.currentSave.currentDate,
    )
    if (res.accepted) {
      player.value = (await playersRepo.getById(player.value.id)) ?? player.value
      showRenewForm.value = false
      feedbackType.value = 'success'
      feedbackMsg.value = t('player.renewSuccess')
    } else {
      feedbackType.value = 'error'
      const requested = res.requestedSalary ? ` (${formatCurrency(res.requestedSalary)}/sem)` : ''
      feedbackMsg.value = `${t('player.renewRejected')}${requested}`
    }
  } catch (e) {
    feedbackType.value = 'error'
    feedbackMsg.value = e instanceof Error ? e.message : t('player.renewRejected')
  } finally {
    actionBusy.value = false
  }
}

async function handleRelease(): Promise<void> {
  if (!player.value) return
  actionBusy.value = true
  feedbackMsg.value = ''
  try {
    await transferStore.releaseClubPlayer(player.value.id)
    confirmingRelease.value = false
    await router.push({ name: 'squad' })
  } catch (e) {
    feedbackType.value = 'error'
    feedbackMsg.value = e instanceof Error ? e.message : t('player.releaseError')
  } finally {
    actionBusy.value = false
  }
}
const availabilityLabels = computed(() => {
  if (!player.value) return []
  const labels: string[] = []
  if (player.value.injuryMatchesRemaining) {
    labels.push(t('squad.injuredForMatches', { count: player.value.injuryMatchesRemaining }))
  }
  if (player.value.suspensionMatchesRemaining) {
    labels.push(t('squad.suspendedForMatches', { count: player.value.suspensionMatchesRemaining }))
  }
  return labels
})

const ATTR_KEYS = [
  'finishing',
  'passing',
  'defending',
  'speed',
  'physical',
  'technique',
  'reflexes',
] as const

function attrLabel(key: string): string {
  const known = ATTR_KEYS.find((k) => k === key)
  return known ? t(`squad.columns.${known}`) : key
}

function moraleColor(v: number): string {
  if (v > 75) return 'var(--color-primary)'
  if (v > 50) return 'var(--color-warning)'
  return 'var(--color-danger)'
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 0,
  }).format(value)
}

onMounted(async () => {
  const id = route.params.id as string
  try {
    player.value = (await playersRepo.getById(id)) ?? null
  } catch (e) {
    console.error(e)
  } finally {
    loading.value = false
  }
})
</script>

<style scoped>
.detail {
  display: grid;
  grid-template-columns: 360px minmax(0, 1fr);
  gap: var(--spacing-sm);
}
.id-card {
  display: grid;
  justify-items: center;
  gap: 10px;
  padding: var(--spacing-md);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  box-shadow: var(--shadow-card);
  align-content: start;
}
.name {
  margin: 0;
  font-family: var(--font-display);
  font-size: 18px;
  color: var(--color-text);
  text-align: center;
}
.meta,
.salary {
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--color-text-secondary);
}
.availability {
  display: grid;
  gap: 3px;
  color: var(--color-danger);
  font-size: 11px;
}
.mini {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
}
.mini .label {
  width: 64px;
  font-family: var(--font-mono);
  font-size: 10px;
  text-transform: uppercase;
  color: var(--color-text-secondary);
}
.bar {
  flex: 1;
  height: 6px;
  border-radius: 9999px;
  background: var(--color-border);
  overflow: hidden;
}
.fill {
  height: 100%;
}
.val {
  width: 34px;
  text-align: right;
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--color-text);
}
.attrs-card {
  display: grid;
  gap: 10px;
  padding: var(--spacing-md);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  box-shadow: var(--shadow-card);
  align-content: start;
}
.attrs-card h2 {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--color-text);
}
.hist-title {
  margin-top: 8px;
}
.attr-row {
  display: flex;
  align-items: center;
  gap: 10px;
}
.attr-label {
  width: 100px;
  font-size: 12px;
  color: var(--color-text-secondary);
}
.attr-bar {
  flex: 1;
  height: 6px;
  border-radius: 9999px;
  background: var(--color-border);
  overflow: hidden;
}
.attr-fill {
  height: 100%;
  background: var(--color-primary);
}
.attr-val {
  width: 32px;
  text-align: center;
  font-family: var(--font-mono);
  font-size: 12px;
  color: var(--color-text);
}
.history {
  width: 100%;
  border-collapse: collapse;
}
.history th,
.history td {
  text-align: left;
  padding: 6px 10px;
  border-bottom: 1px solid var(--color-border);
  font-size: 12px;
  color: var(--color-text);
}
.muted {
  color: var(--color-text-secondary);
  font-size: 12px;
}
.center {
  text-align: center;
  padding: 48px 0;
}
.contract-actions {
  width: 100%;
  display: grid;
  gap: 10px;
  margin-top: 8px;
  padding-top: 10px;
  border-top: 1px solid var(--color-border);
}
.action-buttons {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.btn-primary,
.btn-secondary,
.btn-danger {
  flex: 1;
  padding: 7px 10px;
  border-radius: 6px;
  border: 1px solid var(--color-border);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}
.btn-primary {
  background: var(--color-primary);
  color: #fff;
  border-color: var(--color-primary);
}
.btn-secondary {
  background: var(--color-surface);
  color: var(--color-text);
}
.btn-danger {
  background: var(--color-danger);
  color: #fff;
  border-color: var(--color-danger);
}
.contract-form,
.release-confirm {
  display: grid;
  gap: 8px;
  padding: 10px;
  border: 1px solid var(--color-border);
  border-radius: 6px;
  background: var(--color-bg);
}
.field {
  display: grid;
  gap: 4px;
  font-size: 11px;
  color: var(--color-text-secondary);
}
.field input,
.field select {
  padding: 6px 8px;
  border: 1px solid var(--color-border);
  border-radius: 4px;
  background: var(--color-surface);
  color: var(--color-text);
  font-size: 12px;
}
.feedback {
  margin: 0;
  font-size: 12px;
  padding: 6px 8px;
  border-radius: 4px;
}
.feedback.success {
  color: var(--color-success);
  background: color-mix(in srgb, var(--color-success) 12%, transparent);
}
.feedback.error {
  color: var(--color-danger);
  background: color-mix(in srgb, var(--color-danger) 12%, transparent);
}

@media (max-width: 900px) {
  .detail {
    grid-template-columns: 1fr;
  }
}
</style>
