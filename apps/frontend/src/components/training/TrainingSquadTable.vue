<template>
  <BaseTable
    :title="t('training.squad.title')"
    icon="groups"
    :count="rows.length"
    :empty="rows.length === 0"
  >
    <template #header-actions>
      <select
        v-model="order"
        :aria-label="t('training.squad.sortBy')"
        class="px-3 py-1.5 rounded-lg bg-surface-container-high border border-outline-variant/30 text-on-surface text-xs"
      >
        <option v-for="id in ORDERS" :key="id" :value="id">
          {{ t(`training.squad.sort.${id}`) }}
        </option>
      </select>
    </template>
    <thead>
      <tr>
        <th>{{ t('training.squad.player') }}</th>
        <th class="text-right">{{ t('training.squad.age') }}</th>
        <th>{{ t('training.squad.fitness') }}</th>
        <th>{{ t('training.squad.trend') }}</th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="row in rows" :key="row.player.id">
        <td><PlayerCell :player="row.player" /></td>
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
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Club, Player } from '@eleven/shared-types'
import { forecastDevelopment, type StaffEffects } from '@eleven/simulation-engine'
import BaseTable from '@/components/base/BaseTable.vue'
import MeterBar from '@/components/app/MeterBar.vue'
import PlayerCell from '@/components/app/PlayerCell.vue'
import { comparePlayerPosition } from '@/utils/playerPositions'
import {
  developmentTrend,
  nextWeekFitness,
  TIRED_FITNESS,
  type DevelopmentTrend,
} from '@/utils/training'

const ORDERS = ['trend', 'fitness', 'position', 'age'] as const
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

const order = ref<(typeof ORDERS)[number]>('trend')

const rows = computed(() =>
  props.players
    .map((player) => {
      const forecast = forecastDevelopment(player, props.club, props.effects)
      return {
        player,
        perYear: forecast.perYear,
        trend: developmentTrend(forecast),
        fitness: Math.round(player.fitness),
        nextFitness: Math.round(nextWeekFitness(player, props.change)),
      }
    })
    .sort((a, b) => {
      if (order.value === 'trend') return b.perYear - a.perYear
      if (order.value === 'fitness') return a.player.fitness - b.player.fitness
      if (order.value === 'age') return a.player.age - b.player.age
      return comparePlayerPosition(a.player, b.player)
    }),
)

const fitnessLevel = (fitness: number) =>
  fitness < TIRED_FITNESS - 15 ? 'critical' : fitness < TIRED_FITNESS ? 'warning' : 'secure'
</script>
