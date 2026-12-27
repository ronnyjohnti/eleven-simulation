<template>
  <SectionPanel :title="t('training.plan.title')" icon="calendar_view_week">
    <p class="text-xs text-on-surface-variant">{{ t('training.plan.hint') }}</p>
    <div class="flex flex-wrap gap-2" role="group" :aria-label="t('training.presets.title')">
      <button
        v-for="preset in TRAINING_PRESETS"
        :key="preset.id"
        type="button"
        class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
        :class="
          isSamePlan(preset.sessions, sessions)
            ? 'bg-primary text-on-primary'
            : 'bg-surface-container-high text-on-surface hover:bg-surface-container-highest'
        "
        :aria-pressed="isSamePlan(preset.sessions, sessions)"
        @click="$emit('change', preset.sessions)"
      >
        <span class="material-symbols-outlined text-[16px]">{{ preset.icon }}</span>
        {{ t(`training.presets.${preset.id}`) }}
      </button>
    </div>

    <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
      <article
        v-for="focus in TRAINING_FOCI"
        :key="focus.id"
        class="flex flex-col gap-2.5 p-3 rounded-lg border transition-colors"
        :class="
          intensityOf(focus.id) === null
            ? 'border-outline-variant/20 bg-surface-container'
            : 'border-primary/60 bg-primary/5'
        "
      >
        <label class="flex items-center gap-2.5 text-sm font-semibold text-on-surface cursor-pointer">
          <input
            type="checkbox"
            class="w-4 h-4 accent-[var(--color-primary)]"
            :checked="intensityOf(focus.id) !== null"
            :disabled="sessions.length === 1 && intensityOf(focus.id) !== null"
            @change="toggle(focus.id)"
          />
          <span class="material-symbols-outlined text-[20px] text-primary">{{ focus.icon }}</span>
          {{ t(`training.foci.${focus.id}`) }}
        </label>
        <p class="text-xs text-on-surface-variant">{{ t(`training.descriptions.${focus.id}`) }}</p>
        <template v-if="intensityOf(focus.id) !== null">
          <label class="flex items-center gap-3 text-xs text-on-surface-variant">
            {{ t('training.intensity') }}
            <input
              type="range"
              min="10"
              max="100"
              step="5"
              class="flex-1 min-w-0 accent-[var(--color-primary)]"
              :value="intensityOf(focus.id)"
              @change="setIntensity(focus.id, Number(($event.target as HTMLInputElement).value))"
            />
            <strong class="w-10 text-right font-data-mono text-on-surface">
              {{ intensityOf(focus.id) }}%
            </strong>
          </label>
          <ul class="flex flex-col gap-1 text-xs text-on-surface">
            <li v-if="focus.id !== 'rest'">
              {{ attributeNames(focus.id) }}:
              {{ t('training.focusGrowth', { value: growthBonus(focus.id) }) }}
            </li>
            <li>{{ t('training.fitnessEffect', { value: fitnessEffect(focus.id) }) }}</li>
          </ul>
        </template>
      </article>
    </div>
  </SectionPanel>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import {
  focusGrowthBonus,
  getFocusAttributes,
  weeklyTrainingFitness,
  type TrainingFocus,
  type TrainingSession,
} from '@eleven/simulation-engine'
import SectionPanel from '@/components/app/SectionPanel.vue'
import { formatPoints } from '@/utils/formatters'
import { isSamePlan, TRAINING_FOCI, TRAINING_PRESETS } from '@/utils/training'

const DEFAULT_INTENSITY = 50

const props = defineProps<{ sessions: TrainingSession[]; fatigueFactor: number }>()
const emit = defineEmits<{ change: [sessions: TrainingSession[]] }>()

const { t, locale } = useI18n()

const intensityOf = (focus: TrainingFocus) =>
  props.sessions.find((session) => session.focus === focus)?.intensity ?? null

function toggle(focus: TrainingFocus) {
  emit(
    'change',
    intensityOf(focus) === null
      ? [...props.sessions, { focus, intensity: DEFAULT_INTENSITY }]
      : props.sessions.filter((session) => session.focus !== focus),
  )
}

function setIntensity(focus: TrainingFocus, intensity: number) {
  emit(
    'change',
    props.sessions.map((session) => (session.focus === focus ? { focus, intensity } : session)),
  )
}

const attributeNames = (focus: TrainingFocus) =>
  getFocusAttributes(focus)
    .map((key) => t(`tacticsView.attributes.${key}`))
    .join(', ')
const growthBonus = (focus: TrainingFocus) =>
  Math.round(focusGrowthBonus(intensityOf(focus) ?? 0, props.sessions.length) * 100)
const fitnessEffect = (focus: TrainingFocus) =>
  formatPoints(
    weeklyTrainingFitness([{ focus, intensity: intensityOf(focus) ?? 0 }], props.fatigueFactor),
    locale.value,
  )
</script>
