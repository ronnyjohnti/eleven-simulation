<template>
  <BaseTable
    :title="t('transfers.tabs.history')"
    icon="history"
    :count="records.length"
    :empty="records.length === 0"
    empty-icon="history"
  >
    <thead>
      <tr class="select-none">
        <th class="cursor-pointer hover:text-on-surface" @click="sortBy('date')">
          <div class="flex items-center gap-1">
            <span>{{ t('transfers.historyTable.date') }}</span>
            <span v-if="sortKey === 'date'" class="text-primary text-[10px]">{{ sortOrder === 'asc' ? '↑' : '↓' }}</span>
          </div>
        </th>
        <th class="cursor-pointer hover:text-on-surface" @click="sortBy('player')">
          <div class="flex items-center gap-1">
            <span>{{ t('transfers.historyTable.player') }}</span>
            <span v-if="sortKey === 'player'" class="text-primary text-[10px]">{{ sortOrder === 'asc' ? '↑' : '↓' }}</span>
          </div>
        </th>
        <th class="cursor-pointer hover:text-on-surface" @click="sortBy('route')">
          <div class="flex items-center gap-1">
            <span>{{ t('transfers.historyTable.route') }}</span>
            <span v-if="sortKey === 'route'" class="text-primary text-[10px]">{{ sortOrder === 'asc' ? '↑' : '↓' }}</span>
          </div>
        </th>
        <th class="text-right cursor-pointer hover:text-on-surface" @click="sortBy('fee')">
          <div class="flex items-center justify-end gap-1">
            <span>{{ t('transfers.historyTable.fee') }}</span>
            <span v-if="sortKey === 'fee'" class="text-primary text-[10px]">{{ sortOrder === 'asc' ? '↑' : '↓' }}</span>
          </div>
        </th>
      </tr>
    </thead>
    <tbody class="divide-y divide-outline-variant/30 text-on-surface font-data-mono">
      <tr
        v-for="rec in sortedRecords"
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
          <span class="text-outline">{{ getClubName(rec.fromClubId) }}</span>
          <span class="mx-1.5 text-primary">→</span>
          <span class="text-on-surface font-medium">{{ getClubName(rec.toClubId) }}</span>
        </td>
        <td class="text-right font-bold text-primary">
          {{ formatCurrency(rec.fee) }}
        </td>
      </tr>
    </tbody>
  </BaseTable>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { TransferRecord } from '@eleven/shared-types'
import BaseTable from '@/components/base/BaseTable.vue'
import { formatCompactNumber } from '@/utils/formatters'
import { formatGameDate } from '@/utils/gameText'

const props = defineProps<{
  records: TransferRecord[]
  getPlayerName: (id: string) => string
  getClubName: (id: string) => string
}>()

const emit = defineEmits<{
  (e: 'viewPlayer', playerId: string): void
}>()

const { t } = useI18n()

type HistorySortKey = 'date' | 'player' | 'route' | 'fee'

const sortKey = ref<HistorySortKey>('date')
const sortOrder = ref<'asc' | 'desc'>('desc')

function sortBy(key: HistorySortKey): void {
  if (sortKey.value === key) {
    sortOrder.value = sortOrder.value === 'asc' ? 'desc' : 'asc'
  } else {
    sortKey.value = key
    sortOrder.value = key === 'player' || key === 'route' ? 'asc' : 'desc'
  }
}

const sortedRecords = computed(() => {
  const dir = sortOrder.value === 'asc' ? 1 : -1
  return [...props.records].sort((a, b) => {
    if (sortKey.value === 'date') {
      return (new Date(a.date).getTime() - new Date(b.date).getTime()) * dir
    }
    if (sortKey.value === 'player') {
      const nameA = props.getPlayerName(a.playerId)
      const nameB = props.getPlayerName(b.playerId)
      return nameA.localeCompare(nameB) * dir
    }
    if (sortKey.value === 'route') {
      const routeA = `${props.getClubName(a.fromClubId)} ${props.getClubName(a.toClubId)}`
      const routeB = `${props.getClubName(b.fromClubId)} ${props.getClubName(b.toClubId)}`
      return routeA.localeCompare(routeB) * dir
    }
    if (sortKey.value === 'fee') {
      return (a.fee - b.fee) * dir
    }
    return 0
  })
})

function formatCurrency(value: number): string {
  if (value >= 1_000_000) {
    return `R$ ${formatCompactNumber(value)}`
  }
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 0,
  }).format(value)
}
</script>
