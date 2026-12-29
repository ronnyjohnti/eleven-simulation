<template>
  <BaseTable
    :title="t('transfers.tabs.history')"
    icon="history"
    :count="records.length"
    :empty="records.length === 0"
    empty-icon="history"
  >
    <template #header-actions>
      <slot name="actions" />
    </template>
    <thead>
      <tr class="select-none">
        <SortHeader
          v-for="column in COLUMNS"
          :key="column.key"
          :column="column.key"
          :sort="sort"
          :class="column.align"
          @toggle="sortBy"
        >
          {{ t(`transfers.historyTable.${column.key}`) }}
        </SortHeader>
      </tr>
    </thead>
    <tbody class="divide-y divide-outline-variant/30 text-on-surface font-data-mono">
      <tr
        v-for="rec in page.items.value"
        :key="rec.id"
        class="hover:bg-surface-container transition-colors"
      >
        <td class="text-outline text-xs">
          {{ formatGameDate(rec.date) }}
        </td>
        <td class="font-body-md font-semibold text-on-surface hover:text-primary cursor-pointer" @click="emit('viewPlayer', rec.playerId)">
          {{ getPlayerName(rec.playerId) }}
        </td>
        <td class="font-body-sm text-on-surface-variant">
          <span class="text-outline">{{ rec.fromClubId ? getClubName(rec.fromClubId) : t('transfers.historyTable.freeAgent') }}</span>
          <span class="mx-1.5 text-primary">→</span>
          <span class="text-on-surface font-medium">{{ getClubName(rec.toClubId) }}</span>
        </td>
        <td class="text-right font-bold text-primary">
          {{ formatOriginalMoney(rec.fee, currencyOfDeal(rec.toClubId, rec.fromClubId)) }}
        </td>
      </tr>
      <tr v-if="page.hidden.value > 0">
        <td colspan="4" class="text-center">
          <button
            type="button"
            class="py-2 text-primary font-label-md text-label-md hover:underline cursor-pointer"
            @click="page.more"
          >
            {{ t('transfers.historyTable.showMore', { count: page.hidden.value }) }}
          </button>
        </td>
      </tr>
    </tbody>
  </BaseTable>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { TransferRecord } from '@eleven/shared-types'
import SortHeader from '@/components/app/SortHeader.vue'
import BaseTable from '@/components/base/BaseTable.vue'
import { usePartialList } from '@/composables/usePartialList'
import { useTableSort } from '@/composables/useTableSort'
import { formatGameDate } from '@/utils/gameText'
import { currencyOfDeal, formatOriginalMoney } from '@/utils/money'

const props = defineProps<{
  records: TransferRecord[]
  getPlayerName: (id: string) => string
  getClubName: (id: string) => string
}>()

const emit = defineEmits<{
  (e: 'viewPlayer', playerId: string): void
}>()

const { t } = useI18n()

const COLUMNS = [
  { key: 'date', align: '' },
  { key: 'player', align: '' },
  { key: 'route', align: '' },
  { key: 'fee', align: 'text-right' },
] as const

const { sort, sortBy, sorted } = useTableSort(
  () => props.records,
  {
    date: (record) => Date.parse(record.date),
    player: (record) => props.getPlayerName(record.playerId),
    route: (record) =>
      `${props.getClubName(record.fromClubId)} ${props.getClubName(record.toClubId)}`,
    fee: (record) => record.fee,
  },
  { initial: { key: 'date', order: 'desc' }, remember: 'transfers.history' },
)
/** The whole world makes hundreds of deals a year: too many rows to draw at once. */
const page = usePartialList(sorted)
</script>
