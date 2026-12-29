<template>
  <SectionPanel :title="step ? stepLabel(step) : ''" icon="event">
    <template #action>
      <div class="flex items-center gap-1">
        <button
          type="button"
          class="p-1.5 rounded-lg text-on-surface hover:bg-surface-container-high disabled:opacity-40 cursor-pointer"
          :aria-label="t('competitions.previousRound')"
          :disabled="index <= 0"
          @click="selected = index - 1"
        >
          <span class="material-symbols-outlined text-[20px]">chevron_left</span>
        </button>
        <select
          :value="index"
          :aria-label="t('competitions.selectRound')"
          class="px-3 py-1.5 rounded-lg bg-surface-container-high border border-outline-variant/30 text-on-surface text-xs"
          @change="selected = Number(($event.target as HTMLSelectElement).value)"
        >
          <option v-for="(item, position) in steps" :key="item.key" :value="position">
            {{ stepLabel(item) }}
          </option>
        </select>
        <button
          type="button"
          class="p-1.5 rounded-lg text-on-surface hover:bg-surface-container-high disabled:opacity-40 cursor-pointer"
          :aria-label="t('competitions.nextRound')"
          :disabled="index >= steps.length - 1"
          @click="selected = index + 1"
        >
          <span class="material-symbols-outlined text-[20px]">chevron_right</span>
        </button>
      </div>
    </template>

    <div v-for="day in days" :key="day.key" class="flex flex-col gap-1">
      <h3 class="text-xs text-on-surface-variant text-center py-1 first-letter:uppercase">
        {{
          formatDatePart(day.key, locale, {
            weekday: 'long',
            day: '2-digit',
            month: 'long',
            year: 'numeric',
          })
        }}
      </h3>
      <FixtureRow
        v-for="match in day.matches"
        :key="match.id"
        :match="match"
        :clubs="clubs"
        :own-club-id="ownClubId"
        @select="$emit('select', $event)"
      />
    </div>
  </SectionPanel>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Club, Match } from '@eleven/shared-types'
import { useScreenState } from '@/composables/useScreenState'
import { useSaveStore } from '@/stores/useSaveStore'
import FixtureRow from '@/components/fixtures/FixtureRow.vue'
import SectionPanel from '@/components/app/SectionPanel.vue'
import { currentStepIndex, matchSteps, sortByDate, type MatchStep } from '@/utils/fixtures'
import { formatDatePart } from '@/utils/formatters'

const props = defineProps<{
  matches: Match[]
  clubs: Record<string, Club>
  ownClubId: string
  roundLabel: (round: number, matchday?: number) => string
}>()

defineEmits<{ select: [match: Match] }>()

const { t, locale } = useI18n()

/** Position of the round picked by the user; until then, or in another week, the one being played. */
const selected = useScreenState<number | null>(
  `fixtures.${props.matches[0]?.competitionId}.${useSaveStore().currentSave?.currentDate}`,
  () => null,
)

const steps = computed(() => matchSteps(props.matches))
const index = computed(() => selected.value ?? currentStepIndex(steps.value))
const step = computed(() => steps.value[index.value])
const stepLabel = ({ round, matchday }: MatchStep) => props.roundLabel(round, matchday)

const days = computed(() => {
  const byDay = new Map<string, Match[]>()
  for (const match of sortByDate(step.value?.matches ?? [])) {
    const key = match.date.slice(0, 10)
    byDay.set(key, [...(byDay.get(key) ?? []), match])
  }
  return [...byDay].map(([key, matches]) => ({ key, matches }))
})
</script>
