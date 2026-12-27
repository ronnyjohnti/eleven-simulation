<template>
  <CompetitionPanel :title="roundLabel(round)" icon="event">
    <template #action>
      <div class="flex items-center gap-1">
        <button
          type="button"
          class="p-1.5 rounded-lg text-on-surface hover:bg-surface-container-high disabled:opacity-40 cursor-pointer"
          :aria-label="t('competitions.previousRound')"
          :disabled="round <= firstRound"
          @click="selected = round - 1"
        >
          <span class="material-symbols-outlined text-[20px]">chevron_left</span>
        </button>
        <select
          :value="round"
          :aria-label="t('competitions.selectRound')"
          class="px-3 py-1.5 rounded-lg bg-surface-container-high border border-outline-variant/30 text-on-surface text-xs"
          @change="selected = Number(($event.target as HTMLSelectElement).value)"
        >
          <option v-for="number in rounds" :key="number" :value="number">
            {{ roundLabel(number) }}
          </option>
        </select>
        <button
          type="button"
          class="p-1.5 rounded-lg text-on-surface hover:bg-surface-container-high disabled:opacity-40 cursor-pointer"
          :aria-label="t('competitions.nextRound')"
          :disabled="round >= lastRound"
          @click="selected = round + 1"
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
  </CompetitionPanel>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Club, Match } from '@eleven/shared-types'
import FixtureRow from '@/components/fixtures/FixtureRow.vue'
import CompetitionPanel from './CompetitionPanel.vue'
import { currentRoundNumber, sortByDate } from '@/utils/fixtures'
import { formatDatePart } from '@/utils/formatters'

const props = defineProps<{
  matches: Match[]
  clubs: Record<string, Club>
  ownClubId: string
  roundLabel: (round: number) => string
}>()

defineEmits<{ select: [match: Match] }>()

const { t, locale } = useI18n()

/** Round picked by the user; until then, the one being played. */
const selected = ref<number | null>(null)

const rounds = computed(() =>
  [...new Set(props.matches.map((match) => match.round))].sort((a, b) => a - b),
)
const firstRound = computed(() => rounds.value[0] ?? 1)
const lastRound = computed(() => rounds.value.at(-1) ?? 1)
const round = computed(() => selected.value ?? currentRoundNumber(props.matches) ?? 1)

const days = computed(() => {
  const byDay = new Map<string, Match[]>()
  for (const match of sortByDate(props.matches.filter((item) => item.round === round.value))) {
    const key = match.date.slice(0, 10)
    byDay.set(key, [...(byDay.get(key) ?? []), match])
  }
  return [...byDay].map(([key, matches]) => ({ key, matches }))
})
</script>
