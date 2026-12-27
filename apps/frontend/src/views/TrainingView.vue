<template>
  <PageShell>
    <h1 class="page-title">{{ t('training.title') }}</h1>

    <div v-if="trainingStore.isLoading" class="muted">{{ t('common.loading') }}</div>
    <p v-else-if="trainingStore.error" class="error" role="alert">{{ trainingStore.error }}</p>

    <div v-else class="training-content">
      <div class="sessions-header">
        <h2>{{ t('training.weekGrid') }}</h2>
        <p class="subtitle">{{ t('training.weekGridHint') }}</p>
      </div>

      <div class="weekly-sessions-list">
        <div
          v-for="f in foci"
          :key="f"
          class="session-row"
          :class="{ active: isFocusActive(f) }"
        >
          <div class="session-info">
            <label class="session-toggle">
              <input
                type="checkbox"
                :checked="isFocusActive(f)"
                @change="toggleFocus(f)"
              />
              <span class="focus-name">{{ t(`training.foci.${f}`) }}</span>
            </label>
            <span class="focus-desc">{{ t(`training.descriptions.${f}`) }}</span>
            <span class="focus-impact">{{ focusImpact(f, getFocusIntensity(f)) }}</span>
          </div>

          <div v-if="isFocusActive(f)" class="session-slider-box">
            <span class="slider-label">{{ t('training.intensity') }}</span>
            <input
              type="range"
              min="10"
              max="100"
              step="10"
              :value="getFocusIntensity(f)"
              @input="updateFocusIntensity(f, Number(($event.target as HTMLInputElement).value))"
            />
            <strong>{{ getFocusIntensity(f) }}%</strong>
          </div>
        </div>
      </div>
    </div>
  </PageShell>
</template>

<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useTrainingStore } from '@/stores/useTrainingStore'
import {
  maxWeeklyDevelopment,
  type TrainingFocus,
  type TrainingSession,
} from '@eleven/simulation-engine'
import { errorText } from '@/utils/gameText'
import PageShell from '@/components/base/PageShell.vue'

const { t, locale } = useI18n()
const trainingStore = useTrainingStore()

const WEEKS_PER_YEAR = 52

const foci: TrainingFocus[] = ['physical', 'technical', 'tactical', 'rest']

const activeSessions = computed<TrainingSession[]>(() => {
  return trainingStore.currentPlan?.sessions && trainingStore.currentPlan.sessions.length > 0
    ? trainingStore.currentPlan.sessions
    : [
        {
          focus: trainingStore.currentPlan?.focus ?? 'physical',
          intensity: trainingStore.currentPlan?.intensity ?? 50,
        },
      ]
})

function isFocusActive(f: TrainingFocus): boolean {
  return activeSessions.value.some((s) => s.focus === f)
}

function getFocusIntensity(f: TrainingFocus): number {
  const session = activeSessions.value.find((s) => s.focus === f)
  return session?.intensity ?? 50
}

function focusImpact(focus: TrainingFocus, intensity: number): string {
  if (focus === 'rest') return `+${Math.round(intensity * 0.1)}% ${t('squad.columns.fitness')}`
  const perYear = maxWeeklyDevelopment(intensity, activeSessions.value.length) * WEEKS_PER_YEAR
  const development = t('training.developmentLimit', {
    value: perYear.toLocaleString(locale.value, { maximumFractionDigits: 1 }),
  })
  if (focus !== 'physical') return development
  return `${development} · −${Math.round(intensity * 0.04)}% ${t('squad.columns.fitness')}`
}

async function toggleFocus(f: TrainingFocus): Promise<void> {
  let updated = [...activeSessions.value]
  if (isFocusActive(f)) {
    if (updated.length <= 1) {
      trainingStore.error = t('errors.noTraining')
      return
    }
    updated = updated.filter((s) => s.focus !== f)
  } else {
    updated.push({ focus: f, intensity: 50 })
  }
  try {
    await trainingStore.setSessions(updated)
  } catch (cause) {
    trainingStore.error = errorText(cause)
  }
}

async function updateFocusIntensity(f: TrainingFocus, intensity: number): Promise<void> {
  const updated = activeSessions.value.map((s) =>
    s.focus === f ? { ...s, intensity } : s,
  )
  try {
    await trainingStore.setSessions(updated)
  } catch (cause) {
    trainingStore.error = errorText(cause)
  }
}

onMounted(async () => {
  try {
    await trainingStore.loadCurrentPlan()
  } catch (cause) {
    trainingStore.error = errorText(cause)
  }
})
</script>

<style scoped>
.page-title {
  font-family: var(--font-display);
  font-size: 22px;
  font-weight: 500;
  color: var(--color-text);
  margin: 0;
}
.training-content {
  display: grid;
  gap: var(--spacing-md);
}
.sessions-header h2 {
  margin: 0;
  font-size: 16px;
  color: var(--color-text);
}
.subtitle {
  margin: 4px 0 0;
  font-size: 13px;
  color: var(--color-text-secondary);
}
.weekly-sessions-list {
  display: grid;
  gap: var(--spacing-sm);
}
.session-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--spacing-md);
  padding: var(--spacing-md);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  transition: border-color 0.15s ease;
}
.session-row.active {
  border-color: var(--color-primary);
  background: color-mix(in srgb, var(--color-primary) 4%, var(--color-surface));
}
.session-info {
  display: grid;
  gap: 4px;
}
.session-toggle {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
}
.session-toggle input[type='checkbox'] {
  width: 18px;
  height: 18px;
  accent-color: var(--color-primary);
}
.focus-name {
  font-weight: 600;
  font-size: 15px;
  color: var(--color-text);
}
.focus-desc {
  font-size: 12px;
  color: var(--color-text-secondary);
}
.focus-impact {
  font-family: var(--font-mono);
  font-size: 12px;
  color: var(--color-primary);
  font-weight: 600;
}
.session-slider-box {
  display: flex;
  align-items: center;
  gap: var(--spacing-sm);
  background: var(--color-bg);
  padding: 8px 12px;
  border-radius: var(--radius-control);
  border: 1px solid var(--color-border);
}
.slider-label {
  font-size: 11px;
  color: var(--color-text-secondary);
}
.session-slider-box input[type='range'] {
  width: 140px;
  accent-color: var(--color-primary);
}
.session-slider-box strong {
  font-family: var(--font-mono);
  font-size: 13px;
  min-width: 44px;
  text-align: right;
  color: var(--color-text);
}
.error {
  color: var(--color-danger);
  font-size: 13px;
}
</style>
