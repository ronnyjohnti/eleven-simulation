<template>
  <BaseTable
    :title="t('training.squad.title')"
    icon="groups"
    :count="rows.length"
    :empty="rows.length === 0"
  >
    <thead>
      <tr>
        <SortHeader
          v-for="column in COLUMNS"
          :key="column.key"
          :column="column.key"
          :sort="sort"
          :class="column.align"
          @toggle="sortBy"
        >
          {{ t(`training.squad.${column.key}`) }}
        </SortHeader>
      </tr>
    </thead>
    <tbody>
      <tr v-for="row in sorted" :key="row.player.id">
        <td><PlayerCell :player="row.player" :show-position="false" /></td>
        <td><PositionBadge :position="primaryPosition(row.player)" size="sm" /></td>
        <td class="text-right font-data-mono">{{ row.player.age }}</td>
        <td>
          <div class="flex items-center gap-2 min-w-32">
            <MeterBar class="flex-1" :value="row.fitness" :max="100" :level="fitnessLevel(row.fitness)" />
            <span class="font-data-mono text-xs whitespace-nowrap">
              {{ row.fitness }}% → {{ row.nextFitness }}%
            </span>
          </div>
        </td>
        <td>
          <span class="flex items-center gap-1.5 text-xs whitespace-nowrap">
            <span class="material-symbols-outlined text-[18px]" :class="TRENDS[row.trend].color">
              {{ TRENDS[row.trend].icon }}
            </span>
            {{ t(`training.trends.${row.trend}`) }}
          </span>
        </td>
      </tr>
    </tbody>
  </BaseTable>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Club, Player } from '@eleven/shared-types'
import { forecastDevelopment, type StaffEffects } from '@eleven/simulation-engine'
import BaseTable from '@/components/base/BaseTable.vue'
import MeterBar from '@/components/app/MeterBar.vue'
import PlayerCell from '@/components/app/PlayerCell.vue'
import PositionBadge from '@/components/app/PositionBadge.vue'
import SortHeader from '@/components/app/SortHeader.vue'
import { useTableSort } from '@/composables/useTableSort'
import { positionRank, primaryPosition } from '@/utils/playerPositions'
import {
  developmentTrend,
  nextWeekFitness,
  TIRED_FITNESS,
  type DevelopmentTrend,
} from '@/utils/training'

const COLUMNS = [
  { key: 'player', align: '' },
  { key: 'position', align: '' },
  { key: 'age', align: 'text-right' },
  { key: 'fitness', align: '' },
  { key: 'trend', align: '' },
] as const
const TRENDS: Record<DevelopmentTrend, { icon: string; color: string }> = {
  fast: { icon: 'keyboard_double_arrow_up', color: 'text-primary' },
  up: { icon: 'keyboard_arrow_up', color: 'text-primary' },
  stable: { icon: 'remove', color: 'text-on-surface-variant' },
  down: { icon: 'keyboard_arrow_down', color: 'text-tertiary' },
  fall: { icon: 'keyboard_double_arrow_down', color: 'text-error' },
}

const props = defineProps<{
  players: Player[]
  club: Club
  change: number
  effects: StaffEffects
}>()

const { t } = useI18n()

const rows = computed(() =>
  props.players.map((player) => {
    const forecast = forecastDevelopment(player, props.club, props.effects)
    return {
      player,
      perYear: forecast.perYear,
      trend: developmentTrend(forecast),
      fitness: Math.round(player.fitness),
      nextFitness: Math.round(nextWeekFitness(player, props.change)),
    }
  }),
)
const { sort, sortBy, sorted } = useTableSort(
  () => rows.value,
  {
    player: ({ player }) => player.name,
    position: ({ player }) => positionRank(primaryPosition(player)),
    age: ({ player }) => player.age,
    fitness: ({ player }) => player.fitness,
    trend: ({ perYear }) => perYear,
  },
  {
    initial: { key: 'trend', order: 'desc' },
    remember: 'training',
    ascendingFirst: ['position', 'age', 'fitness'],
  },
)

const fitnessLevel = (fitness: number) =>
  fitness < TIRED_FITNESS - 15 ? 'critical' : fitness < TIRED_FITNESS ? 'warning' : 'secure'
</script>
