<template>
  <div class="flex flex-col gap-5">
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <SectionPanel :title="t('finances.wages.limit')" icon="speed">
        <div class="flex items-baseline justify-between gap-3 text-on-surface">
          <strong class="font-data-mono text-xl">{{ perWeek(projection.weeklyWages) }}</strong>
          <span class="text-xs text-on-surface-variant">
            {{ t('finances.wages.limitValue', { value: perWeek(projection.wageLimit) }) }}
          </span>
        </div>
        <MeterBar :value="projection.weeklyWages" :max="projection.wageLimit" :level="level" />
        <p class="text-xs text-on-surface-variant">
          {{
            t(margin >= 0 ? 'finances.wages.margin' : 'finances.wages.over', {
              value: perWeek(Math.abs(margin)),
            })
          }}
        </p>
      </SectionPanel>

      <SectionPanel :title="t('finances.wages.bySector')" icon="donut_small">
        <div class="flex gap-0.5 h-3 rounded-full overflow-hidden">
          <div
            v-for="sector in sectors"
            :key="sector.id"
            :style="{ width: `${sector.share}%`, background: sector.color }"
          />
        </div>
        <ul class="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 text-xs text-on-surface">
          <li v-for="sector in sectors" :key="sector.id" class="flex items-center gap-2">
            <span class="w-2.5 h-2.5 rounded-full" :style="{ background: sector.color }" />
            {{ t(`finances.wages.sectors.${sector.id}`) }}
            <strong class="ml-auto font-data-mono">
              {{ formatCurrencyBRL(sector.amount) }} • {{ Math.round(sector.share) }}%
            </strong>
          </li>
        </ul>
      </SectionPanel>
    </div>

    <SectionPanel :title="t('finances.wages.players', { count: players.length })" icon="groups">
      <template #action>
        <select
          v-model="order"
          :aria-label="t('finances.wages.sortBy')"
          class="px-3 py-1.5 rounded-lg bg-surface-container-high border border-outline-variant/30 text-on-surface text-xs"
        >
          <option value="salary">{{ t('finances.wages.sort.salary') }}</option>
          <option value="contract">{{ t('finances.wages.sort.contract') }}</option>
        </select>
      </template>
      <table class="w-full text-sm text-on-surface">
        <thead>
          <tr class="text-left text-[11px] uppercase text-on-surface-variant">
            <th class="py-2 font-semibold">{{ t('finances.wages.player') }}</th>
            <th class="py-2 font-semibold text-right">{{ t('finances.wages.weekly') }}</th>
            <th class="py-2 font-semibold text-right hidden sm:table-cell">
              {{ t('finances.wages.share') }}
            </th>
            <th class="py-2 font-semibold text-right">{{ t('finances.wages.contract') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in rows" :key="row.id" class="border-t border-outline-variant/15">
            <td class="py-2">
              <span class="flex items-center gap-2">
                <PositionBadge :position="row.position" size="xs" />
                <RouterLink
                  :to="{ name: 'player', params: { id: row.id } }"
                  class="font-semibold hover:text-primary"
                >
                  {{ row.name }}
                </RouterLink>
              </span>
            </td>
            <td class="py-2 text-right font-data-mono whitespace-nowrap">
              {{ formatCurrencyBRL(row.salary) }}
            </td>
            <td class="py-2 text-right font-data-mono hidden sm:table-cell">
              {{ Math.round(row.share) }}%
            </td>
            <td class="py-2 text-right text-xs">
              {{ formatMonthYear(row.contractUntil, locale) }}
              <span v-if="row.isExpiring" class="block text-[11px] text-error font-semibold">
                {{ t('finances.wages.expiring') }}
              </span>
            </td>
          </tr>
        </tbody>
      </table>
    </SectionPanel>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { Player } from '@eleven/shared-types'
import { addCareerMonths } from '@eleven/simulation-engine'
import MeterBar from '@/components/app/MeterBar.vue'
import PositionBadge from '@/components/app/PositionBadge.vue'
import SectionPanel from '@/components/app/SectionPanel.vue'
import { SQUAD_SECTORS, squadSector, type FinanceProjection } from '@/utils/finances'
import { formatCurrencyBRL, formatMonthYear } from '@/utils/formatters'
import { primaryPosition } from '@/utils/playerPositions'

const EXPIRING_MONTHS = 6

const props = defineProps<{ players: Player[]; projection: FinanceProjection; date: string }>()

const { t, locale } = useI18n()

const order = ref<'salary' | 'contract'>('salary')
const perWeek = (value: number) =>
  t('finances.wages.perWeek', { value: formatCurrencyBRL(value) })

const total = computed(() => Math.max(1, props.projection.weeklyWages))
const margin = computed(() => props.projection.wageLimit - props.projection.weeklyWages)
const level = computed(() => {
  if (margin.value < 0) return 'critical'
  return margin.value < props.projection.wageLimit * 0.05 ? 'warning' : 'secure'
})

const sectors = computed(() =>
  SQUAD_SECTORS.map((id) => {
    const amount = props.players
      .filter((player) => squadSector(primaryPosition(player)) === id)
      .reduce((sum, player) => sum + player.salary, 0)
    return {
      id,
      amount,
      share: (amount / total.value) * 100,
      color: `var(--color-position-${id})`,
    }
  }),
)

const rows = computed(() => {
  const expiresBefore = addCareerMonths(props.date, EXPIRING_MONTHS)
  return props.players
    .map((player) => ({
      id: player.id,
      name: player.displayName ?? player.name,
      position: primaryPosition(player),
      salary: player.salary,
      share: (player.salary / total.value) * 100,
      contractUntil: player.contractUntil,
      isExpiring: player.contractUntil.slice(0, 10) <= expiresBefore,
    }))
    .sort((a, b) =>
      order.value === 'salary'
        ? b.salary - a.salary
        : a.contractUntil.localeCompare(b.contractUntil),
    )
})
</script>
