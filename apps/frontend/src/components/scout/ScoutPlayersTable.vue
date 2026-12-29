<template>
  <BaseTable
    :title="title"
    :icon="icon"
    :count="players.length"
    :empty="players.length === 0"
    :empty-message="emptyMessage"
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
          {{ t(`scout.columns.${column.key}`) }}
        </SortHeader>
        <th />
      </tr>
    </thead>
    <tbody>
      <tr v-for="player in page.items.value" :key="player.id">
        <td><PlayerCell :player="player" :show-position="false" /></td>
        <td><PositionBadge :position="primaryPosition(player)" size="sm" /></td>
        <td class="text-right font-data-mono">{{ player.age }}</td>
        <td>
          <RouterLink
            v-if="player.clubId && clubs.has(player.clubId)"
            :to="{ name: 'club', params: { id: player.clubId } }"
            class="flex items-center gap-2 text-xs hover:text-primary"
          >
            <ClubCrest :club="clubs.get(player.clubId)" :club-id="player.clubId" :size="20" />
            {{ clubs.get(player.clubId)?.shortName }}
          </RouterLink>
          <span v-else class="text-xs text-on-surface-variant">{{ t('scout.noClub') }}</span>
        </td>
        <td class="text-right font-data-mono whitespace-nowrap">
          {{ formatMoney(player.value) }}
        </td>
        <td class="text-right font-data-mono whitespace-nowrap">
          {{ formatPlayerWage(player) }}
        </td>
        <td class="text-right">
          <span
            v-if="reported.has(player.id)"
            class="inline-flex items-center gap-1 text-xs text-primary font-semibold"
          >
            <span class="material-symbols-outlined text-[16px]">check_circle</span>
            {{ t('scout.observed') }}
          </span>
          <RowButton
            v-else
            icon="person_search"
            tone="primary"
            :disabled="busy"
            @click="$emit('observe', player)"
          >
            {{ t('scout.actions.observe') }}
          </RowButton>
        </td>
      </tr>
    </tbody>
  </BaseTable>
  <ShowMoreButton :list="page" />
</template>

<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { Club, Player } from '@eleven/shared-types'
import BaseTable from '@/components/base/BaseTable.vue'
import ClubCrest from '@/components/app/ClubCrest.vue'
import PlayerCell from '@/components/app/PlayerCell.vue'
import PositionBadge from '@/components/app/PositionBadge.vue'
import RowButton from '@/components/app/RowButton.vue'
import ShowMoreButton from '@/components/app/ShowMoreButton.vue'
import SortHeader from '@/components/app/SortHeader.vue'
import { usePartialList } from '@/composables/usePartialList'
import { useTableSort } from '@/composables/useTableSort'
import { formatPlayerWage } from '@/utils/gameText'
import { formatMoney } from '@/utils/money'
import { positionRank, primaryPosition } from '@/utils/playerPositions'

const COLUMNS = [
  { key: 'player', align: '' },
  { key: 'position', align: '' },
  { key: 'age', align: 'text-right' },
  { key: 'club', align: '' },
  { key: 'value', align: 'text-right' },
  { key: 'wage', align: 'text-right' },
] as const

const props = defineProps<{
  title: string
  icon: string
  players: Player[]
  clubs: Map<string, Club>
  reported: Set<string>
  busy: boolean
  emptyMessage: string
  /** Name of the table, under which its order is remembered. */
  name: string
  /** The players come from the best choice to the worst. */
  ranked?: boolean
}>()
defineEmits<{ observe: [player: Player] }>()

const { t } = useI18n()

const { sort, sortBy, sorted } = useTableSort(
  () => props.players,
  {
    received: () => 0,
    player: (player) => player.name,
    position: (player) => positionRank(primaryPosition(player)),
    age: (player) => player.age,
    club: (player) => props.clubs.get(player.clubId ?? '')?.shortName ?? '',
    value: (player) => player.value,
    wage: (player) => player.salary,
  },
  {
    initial: { key: props.ranked ? 'received' : 'value', order: 'desc' },
    remember: props.name,
    ascendingFirst: ['position', 'age'],
  },
)
const page = usePartialList(sorted)
</script>
