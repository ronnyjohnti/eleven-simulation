<template>
  <div class="flex flex-col gap-5">
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <SectionPanel :title="t('finances.wages.limit')" icon="speed">
        <div class="flex items-baseline justify-between gap-3 text-on-surface">
          <strong class="font-data-mono text-xl">{{ formatMonthlyWage(projection.weeklyWages) }}</strong>
          <span class="text-xs text-on-surface-variant">
            {{ t('finances.wages.limitValue', { value: formatMonthlyWage(projection.wageLimit) }) }}
          </span>
        </div>
        <MeterBar :value="projection.weeklyWages" :max="projection.wageLimit" :level="level" />
        <p class="text-xs text-on-surface-variant">
          {{
            t(margin >= 0 ? 'finances.wages.margin' : 'finances.wages.over', {
              value: formatMonthlyWage(Math.abs(margin)),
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
              {{ formatMonthlyWage(sector.amount) }} • {{ Math.round(sector.share) }}%
            </strong>
          </li>
        </ul>
      </SectionPanel>
    </div>

    <BaseTable
      :title="t('finances.wages.players', { count: players.length })"
      icon="groups"
      :empty="players.length === 0"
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
            {{ t(`finances.wages.${column.key}`) }}
          </SortHeader>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in sorted" :key="row.player.id">
          <td>
            <PlayerCell :player="row.player">
              <span v-if="row.loan" class="text-secondary font-semibold">
                {{ t(`finances.wages.loans.${row.loan.kind}`, { club: row.loan.club }) }}
              </span>
            </PlayerCell>
          </td>
          <td class="text-right font-data-mono whitespace-nowrap">
            {{ formatMonthlyWage(row.paid) }}
            <span v-if="row.loan" class="block text-[11px] text-on-surface-variant">
              {{
                t('finances.wages.partOf', {
                  share: Math.round(row.loan.share * 100),
                  value: formatPlayerWage(row.player),
                })
              }}
            </span>
          </td>
          <td class="text-right font-data-mono hidden sm:table-cell">
            {{ Math.round(row.share) }}%
          </td>
          <td class="text-right text-xs">
            {{ formatMonthYear(row.player.contractUntil, locale) }}
            <span v-if="row.isExpiring" class="block text-[11px] text-error font-semibold">
              {{ t('finances.wages.expiring') }}
            </span>
          </td>
        </tr>
      </tbody>
    </BaseTable>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Player } from '@eleven/shared-types'
import { addCareerMonths, isBorrowed, wagePaidBy, wageShareOf } from '@eleven/simulation-engine'
import MeterBar from '@/components/app/MeterBar.vue'
import PlayerCell from '@/components/app/PlayerCell.vue'
import SectionPanel from '@/components/app/SectionPanel.vue'
import SortHeader from '@/components/app/SortHeader.vue'
import BaseTable from '@/components/base/BaseTable.vue'
import { useTableSort } from '@/composables/useTableSort'
import { SQUAD_SECTORS, squadSector, type FinanceProjection } from '@/utils/finances'
import { formatMonthYear } from '@/utils/formatters'
import { primaryPosition } from '@/utils/playerPositions'
import { formatMonthlyWage, formatPlayerWage } from '@/utils/gameText'

const EXPIRING_MONTHS = 6

const COLUMNS = [
  { key: 'player', align: '' },
  { key: 'monthly', align: 'text-right' },
  { key: 'share', align: 'text-right hidden sm:table-cell' },
  { key: 'contract', align: 'text-right' },
] as const

const props = defineProps<{
  /** Everyone on the payroll, the players lent to other clubs included. */
  players: Player[]
  clubId: string
  clubNames: Map<string, string>
  projection: FinanceProjection
  date: string
}>()

const { t, locale } = useI18n()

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
      .reduce((sum, player) => sum + wagePaidBy(player, props.clubId), 0)
    return {
      id,
      amount,
      share: (amount / total.value) * 100,
      color: `var(--color-position-${id})`,
    }
  }),
)

/** Who is the other club of the loan, and the part of the wage that this one pays. */
function loanOf(player: Player) {
  if (!player.loan || !isBorrowed(player)) return undefined
  const isOwner = player.loan.loanedFromClubId === props.clubId
  const other = isOwner ? player.clubId : player.loan.loanedFromClubId
  return {
    kind: isOwner ? 'lentTo' : 'borrowedFrom',
    club: props.clubNames.get(other ?? '') ?? '—',
    share: wageShareOf(player, props.clubId),
  }
}

const rows = computed(() => {
  const expiresBefore = addCareerMonths(props.date, EXPIRING_MONTHS)
  return props.players.map((player) => {
    const paid = wagePaidBy(player, props.clubId)
    return {
      player,
      paid,
      loan: loanOf(player),
      share: (paid / total.value) * 100,
      isExpiring: player.contractUntil.slice(0, 10) <= expiresBefore,
    }
  })
})
const { sort, sortBy, sorted } = useTableSort(
  () => rows.value,
  {
    player: ({ player }) => player.displayName ?? player.name,
    monthly: ({ paid }) => paid,
    share: ({ share }) => share,
    contract: ({ player }) => player.contractUntil,
  },
  { initial: { key: 'monthly', order: 'desc' }, remember: 'finances.wages' },
)
</script>
