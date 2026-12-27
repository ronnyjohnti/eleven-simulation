<template>
  <div class="grid grid-cols-2 xl:grid-cols-4 gap-4">
    <KpiTile
      :label="t('training.kpis.fitness')"
      icon="battery_charging_full"
      :value="`${fitnessNow}% → ${fitnessNext}%`"
      :hint="t('training.kpis.fitnessHint')"
    />
    <KpiTile
      :label="t('training.kpis.load')"
      icon="speed"
      :value="formatPoints(change, locale)"
      :hint="t(change < 0 ? 'training.kpis.loadHint' : 'training.kpis.restHint')"
    />
    <KpiTile
      :label="t('training.kpis.tired')"
      icon="sentiment_stressed"
      :value="tired"
      :hint="t('training.kpis.tiredHint', { value: TIRED_FITNESS })"
    />
    <KpiTile
      :label="t('training.kpis.matches')"
      icon="event"
      :value="weekMatches"
      :hint="t(`training.kpis.matchesHint.${weekMatches > 1 ? 'many' : weekMatches ? 'one' : 'none'}`)"
    />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Player } from '@eleven/shared-types'
import KpiTile from '@/components/app/KpiTile.vue'
import { formatPoints } from '@/utils/formatters'
import { nextWeekFitness, TIRED_FITNESS } from '@/utils/training'

const props = defineProps<{ players: Player[]; change: number; weekMatches: number }>()

const { t, locale } = useI18n()

const average = (values: number[]) =>
  Math.round(values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length))
const fitnessNow = computed(() => average(props.players.map(({ fitness }) => fitness)))
const fitnessNext = computed(() =>
  average(props.players.map((player) => nextWeekFitness(player, props.change))),
)
const tired = computed(
  () => props.players.filter(({ fitness }) => Math.round(fitness) < TIRED_FITNESS).length,
)
</script>
