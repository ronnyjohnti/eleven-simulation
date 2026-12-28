<template>
  <BaseTable
    :title="t('clubView.squad', { count: players.length }, players.length)"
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
          {{ t(`clubView.columns.${column.key}`) }}
        </SortHeader>
      </tr>
    </thead>
    <tbody>
      <tr
        v-for="player in sorted"
        :key="player.id"
        class="cursor-pointer"
        :data-player="player.id"
        @click="openPlayer($event, player.id)"
      >
        <td class="text-center font-data-mono text-on-surface-variant">
          {{ player.shirtNumber ?? '—' }}
        </td>
        <td>
          <PlayerCell :player="player" :show-position="false">
            <span v-if="player.injuryMatchesRemaining" class="text-error font-semibold">
              {{ t('squad.statusBadges.injured') }}
            </span>
            <PlayerListingBadge :listed-for="player.listedFor" />
          </PlayerCell>
        </td>
        <td><PositionBadge :position="primaryPosition(player)" size="sm" /></td>
        <td class="text-center font-data-mono">{{ player.age }}</td>
        <td class="text-center font-data-mono font-bold">{{ calculatePlayerOverall(player) }}</td>
        <td class="text-right font-data-mono whitespace-nowrap">{{ formatMoney(player.value) }}</td>
        <td class="text-right font-data-mono whitespace-nowrap">
          {{ formatMonthlyWage(player.salary) }}
        </td>
        <td class="whitespace-nowrap">{{ formatMonthYear(player.contractUntil, locale) }}</td>
        <td class="text-center font-data-mono"><AppearancesCell :totals="statsOf(player)" /></td>
        <td class="text-center font-data-mono">{{ statsOf(player).goals }}</td>
        <td class="text-center font-data-mono">{{ statsOf(player).assists }}</td>
        <td class="text-center">
          <RatingBadge
            :rating="statsOf(player).appearances ? statsOf(player).averageRating : null"
          />
        </td>
      </tr>
    </tbody>
  </BaseTable>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { Player } from '@eleven/shared-types'
import BaseTable from '@/components/base/BaseTable.vue'
import AppearancesCell from '@/components/app/AppearancesCell.vue'
import PlayerCell from '@/components/app/PlayerCell.vue'
import PlayerListingBadge from '@/components/app/PlayerListingBadge.vue'
import PositionBadge from '@/components/app/PositionBadge.vue'
import RatingBadge from '@/components/app/RatingBadge.vue'
import SortHeader from '@/components/app/SortHeader.vue'
import { useSquadSort } from '@/composables/useSquadSort'
import { formatMonthYear } from '@/utils/formatters'
import { formatMonthlyWage } from '@/utils/gameText'
import { formatMoney } from '@/utils/money'
import { calculatePlayerOverall, primaryPosition } from '@/utils/playerPositions'

const COLUMNS = [
  { key: 'shirtNumber', align: 'text-center' },
  { key: 'name', align: '' },
  { key: 'position', align: '' },
  { key: 'age', align: 'text-center' },
  { key: 'overall', align: 'text-center' },
  { key: 'value', align: 'text-right' },
  { key: 'salary', align: 'text-right' },
  { key: 'contract', align: '' },
  { key: 'appearances', align: 'text-center' },
  { key: 'goals', align: 'text-center' },
  { key: 'assists', align: 'text-center' },
  { key: 'averageRating', align: 'text-center' },
] as const

const props = defineProps<{ players: Player[] }>()

const { t, locale } = useI18n()
const router = useRouter()
const { sort, sortBy, sorted, statsOf } = useSquadSort(() => props.players)

/** The name is a link of its own, which may be opened in another tab. */
function openPlayer(event: MouseEvent, id: string) {
  if ((event.target as HTMLElement).closest('a')) return
  void router.push({ name: 'player', params: { id } })
}
</script>

<style scoped>
/* Twelve columns: closer together, they all fit beside the menu */
tr > th,
tr > td {
  padding-inline: 0.5rem;
}
</style>
