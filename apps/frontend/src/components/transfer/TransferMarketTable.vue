<template>
  <BaseTable
    :title="t('transfers.tabs.market')"
    :count="players.length"
    :empty="players.length === 0"
    empty-icon="search_off"
  >
    <thead>
      <tr class="select-none">
        <th class="cursor-pointer hover:text-on-surface" @click="sortBy('name')">
          <div class="flex items-center gap-1">
            <span>{{ t('squad.columns.name') }}</span>
            <span v-if="sortKey === 'name'" class="text-primary text-[10px]">{{ sortOrder === 'asc' ? '↑' : '↓' }}</span>
          </div>
        </th>
        <th class="text-center cursor-pointer hover:text-on-surface" @click="sortBy('position')">
          <div class="flex items-center justify-center gap-1">
            <span>{{ t('squad.columns.position') }}</span>
            <span v-if="sortKey === 'position'" class="text-primary text-[10px]">{{ sortOrder === 'asc' ? '↑' : '↓' }}</span>
          </div>
        </th>
        <th class="text-center cursor-pointer hover:text-on-surface" @click="sortBy('age')">
          <div class="flex items-center justify-center gap-1">
            <span>{{ t('squad.columns.age') }}</span>
            <span v-if="sortKey === 'age'" class="text-primary text-[10px]">{{ sortOrder === 'asc' ? '↑' : '↓' }}</span>
          </div>
        </th>
        <th class="text-center cursor-pointer hover:text-on-surface" @click="sortBy('ovr')">
          <div class="flex items-center justify-center gap-1">
            <span>OVR</span>
            <span v-if="sortKey === 'ovr'" class="text-primary text-[10px]">{{ sortOrder === 'asc' ? '↑' : '↓' }}</span>
          </div>
        </th>
        <th class="text-right cursor-pointer hover:text-on-surface" @click="sortBy('value')">
          <div class="flex items-center justify-end gap-1">
            <span>{{ t('player.marketValue') }}</span>
            <span v-if="sortKey === 'value'" class="text-primary text-[10px]">{{ sortOrder === 'asc' ? '↑' : '↓' }}</span>
          </div>
        </th>
        <th class="text-right cursor-pointer hover:text-on-surface" @click="sortBy('salary')">
          <div class="flex items-center justify-end gap-1">
            <span>{{ t('player.monthlySalary') }}</span>
            <span v-if="sortKey === 'salary'" class="text-primary text-[10px]">{{ sortOrder === 'asc' ? '↑' : '↓' }}</span>
          </div>
        </th>
        <th class="cursor-pointer hover:text-on-surface" @click="sortBy('club')">
          <div class="flex items-center gap-1">
            <span>{{ t('player.club') }}</span>
            <span v-if="sortKey === 'club'" class="text-primary text-[10px]">{{ sortOrder === 'asc' ? '↑' : '↓' }}</span>
          </div>
        </th>
        <th class="text-right">{{ t('common.actions') }}</th>
      </tr>
    </thead>
    <tbody class="divide-y divide-outline-variant/30 text-on-surface font-data-mono">
      <tr
        v-for="p in sortedPlayers"
        :key="p.id"
        class="hover:bg-surface-container transition-colors group"
      >
        <!-- Jogador -->
        <td class="font-body-md">
          <div class="flex items-center gap-2.5">
            <PlayerPhoto
              :player-id="p.id"
              :name="p.name"
              :size="36"
              class="cursor-pointer hover:opacity-80 transition-opacity"
              @click="emit('viewPlayer', p.id)"
            />
            <div class="flex flex-col">
              <div class="flex items-center gap-1.5">
                <span
                  class="font-semibold text-on-surface hover:text-primary cursor-pointer transition-colors"
                  @click="emit('viewPlayer', p.id)"
                >
                  {{ p.name }}
                  <CountryFlag :country="p.nationality" size="small" />
                </span>
              </div>
              <span v-if="p.displayName && p.displayName !== p.name" class="text-[11px] text-outline">
                {{ p.displayName }}
              </span>
            </div>
          </div>
        </td>

        <!-- Posição -->
        <td class="text-center">
          <PositionBadge :position="playerPosition(p)" size="xs" />
        </td>

        <!-- Idade -->
        <td class="text-center text-on-surface font-medium">
          {{ p.age }}
        </td>

        <!-- OVR -->
        <td class="text-center">
          <span
            class="px-1.5 py-0.5 rounded font-bold text-label-xs"
            :class="ovrClass(playerOverall(p))"
          >
            {{ playerOverall(p) }}
          </span>
        </td>

        <!-- Valor -->
        <td class="text-right font-semibold text-tertiary-container">
          {{ formatCurrency(p.value) }}
        </td>

        <!-- Salário -->
        <td class="text-right text-on-surface-variant text-[12px]">
          {{ formatMonthlyWage(p.salary) }}
        </td>

        <!-- Clube -->
        <td class="font-body-md">
          <div
            v-if="p.clubId"
            class="flex items-center gap-1.5 cursor-pointer hover:text-primary transition-colors"
            @click="emit('viewClub', p.clubId)"
          >
            <ClubCrest :club-id="p.clubId" :size="16" />
            <span class="truncate max-w-[140px] text-xs">{{ getClubName(p.clubId) }}</span>
          </div>
          <span v-else class="text-outline text-xs italic">{{ t('player.freeAgent') }}</span>
        </td>

        <!-- Ações -->
        <td class="text-right">
          <div class="flex items-center justify-end gap-1.5">
            <!-- Watchlist Bookmark -->
            <button
              type="button"
              class="p-1 rounded text-on-surface-variant hover:text-primary transition-colors"
              :title="isWatchlisted(p.id) ? t('transfers.watchlist.remove') : t('transfers.watchlist.add')"
              @click="emit('toggleWatchlist', p.id)"
            >
              <span
                class="material-symbols-outlined text-[18px]"
                :class="{ 'text-primary': isWatchlisted(p.id) }"
              >
                {{ isWatchlisted(p.id) ? 'bookmark' : 'bookmark_border' }}
              </span>
            </button>

            <!-- Negociar CTA -->
            <button
              type="button"
              class="px-3 py-1 bg-primary-container hover:bg-primary text-on-primary font-headline-sm font-bold text-label-xs rounded transition-all uppercase tracking-wider shadow-sm active:scale-95"
              @click="emit('negotiate', p)"
            >
              {{ t('transfers.negotiate') }}
            </button>
          </div>
        </td>
      </tr>
    </tbody>
  </BaseTable>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Player } from '@eleven/shared-types'
import BaseTable from '@/components/base/BaseTable.vue'
import PlayerPhoto from '@/components/app/PlayerPhoto.vue'
import PositionBadge from '@/components/app/PositionBadge.vue'
import CountryFlag from '@/components/app/CountryFlag.vue'
import ClubCrest from '@/components/app/ClubCrest.vue'
import { calculatePlayerOverall, primaryPosition, comparePlayerPosition } from '@/utils/playerPositions'
import { formatCompactNumber } from '@/utils/formatters'
import { formatMonthlyWage } from '@/utils/gameText'

const props = defineProps<{
  players: Player[]
  isWatchlisted: (id: string) => boolean
  getClubName: (id: string) => string
}>()

const emit = defineEmits<{
  (e: 'negotiate', player: Player): void
  (e: 'toggleWatchlist', playerId: string): void
  (e: 'viewPlayer', playerId: string): void
  (e: 'viewClub', clubId: string): void
}>()

const { t } = useI18n()

type SortKey = 'name' | 'position' | 'age' | 'ovr' | 'value' | 'salary' | 'club'

const sortKey = ref<SortKey>('ovr')
const sortOrder = ref<'asc' | 'desc'>('desc')

function sortBy(key: SortKey): void {
  if (sortKey.value === key) {
    sortOrder.value = sortOrder.value === 'asc' ? 'desc' : 'asc'
  } else {
    sortKey.value = key
    sortOrder.value = key === 'name' || key === 'club' ? 'asc' : 'desc'
  }
}

function playerPosition(p: Player): string {
  return primaryPosition(p) ?? p.positions[0]?.code ?? '—'
}

function playerOverall(p: Player): number {
  return Math.round(calculatePlayerOverall(p))
}

const sortedPlayers = computed(() => {
  const dir = sortOrder.value === 'asc' ? 1 : -1
  return [...props.players].sort((a, b) => {
    if (sortKey.value === 'name') {
      return a.name.localeCompare(b.name) * dir
    }
    if (sortKey.value === 'position') {
      return comparePlayerPosition(a, b) * dir
    }
    if (sortKey.value === 'age') {
      return (a.age - b.age) * dir
    }
    if (sortKey.value === 'ovr') {
      return (playerOverall(a) - playerOverall(b)) * dir
    }
    if (sortKey.value === 'value') {
      return ((a.value ?? 0) - (b.value ?? 0)) * dir
    }
    if (sortKey.value === 'salary') {
      return ((a.salary ?? 0) - (b.salary ?? 0)) * dir
    }
    if (sortKey.value === 'club') {
      const clubA = a.clubId ? props.getClubName(a.clubId) : ''
      const clubB = b.clubId ? props.getClubName(b.clubId) : ''
      return clubA.localeCompare(clubB) * dir
    }
    return 0
  })
})

function ovrClass(ovr: number): string {
  if (ovr >= 85) return 'bg-primary/20 text-primary border border-primary/30'
  if (ovr >= 75) return 'bg-secondary/20 text-secondary border border-secondary/30'
  if (ovr >= 65) return 'bg-tertiary-container/20 text-tertiary-container border border-tertiary-container/30'
  return 'bg-surface-variant text-outline'
}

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
