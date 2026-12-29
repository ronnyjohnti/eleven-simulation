<template>
  <div class="flex flex-col gap-3">
    <BaseTable
      :title="title"
      v-bind="$attrs"
      :count="players.length"
      :empty="players.length === 0"
    >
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
            {{ t(column.label) }}
          </SortHeader>
          <th class="text-right">{{ t('common.actions') }}</th>
        </tr>
      </thead>
      <tbody class="divide-y divide-outline-variant/30 text-on-surface font-data-mono">
        <tr
          v-for="p in page.items.value"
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
            {{ formatMoney(p.value) }}
          </td>

          <!-- Salário -->
          <td class="text-right text-on-surface-variant text-[12px]">
            {{ formatPlayerWage(p) }}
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
            <div class="flex items-center justify-end gap-2">
              <slot name="actions" :player="p" />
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
    <ShowMoreButton :list="page" />
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { Player } from '@eleven/shared-types'
import BaseTable from '@/components/base/BaseTable.vue'
import PlayerPhoto from '@/components/app/PlayerPhoto.vue'
import PositionBadge from '@/components/app/PositionBadge.vue'
import CountryFlag from '@/components/app/CountryFlag.vue'
import ClubCrest from '@/components/app/ClubCrest.vue'
import ShowMoreButton from '@/components/app/ShowMoreButton.vue'
import SortHeader from '@/components/app/SortHeader.vue'
import { usePartialList } from '@/composables/usePartialList'
import { useTableSort } from '@/composables/useTableSort'
import { calculatePlayerOverall, positionRank, primaryPosition } from '@/utils/playerPositions'
import { formatPlayerWage } from '@/utils/gameText'
import { formatMoney } from '@/utils/money'

defineOptions({ inheritAttrs: false })

const COLUMNS = [
  { key: 'name', label: 'squad.columns.name', align: '' },
  { key: 'position', label: 'squad.columns.position', align: 'text-center' },
  { key: 'age', label: 'squad.columns.age', align: 'text-center' },
  { key: 'ovr', label: 'clubView.columns.overall', align: 'text-center' },
  { key: 'value', label: 'player.marketValue', align: 'text-right' },
  { key: 'salary', label: 'player.monthlySalary', align: 'text-right' },
  { key: 'club', label: 'player.club', align: '' },
] as const

/** Players that the club may negotiate, in the market or in the list of the observed ones. */
const props = defineProps<{
  title: string
  players: Player[]
  getClubName: (id: string) => string
  /** Name of the table, under which its order is remembered. */
  name: string
}>()

const emit = defineEmits<{
  (e: 'negotiate', player: Player): void
  (e: 'viewPlayer', playerId: string): void
  (e: 'viewClub', clubId: string): void
}>()
defineSlots<{ actions(props: { player: Player }): unknown }>()

const { t } = useI18n()

const playerPosition = (p: Player) => primaryPosition(p) ?? p.positions[0]?.code ?? '—'
const playerOverall = (p: Player) => Math.round(calculatePlayerOverall(p))

const { sort, sortBy, sorted } = useTableSort(
  () => props.players,
  {
    name: (p) => p.name,
    position: (p) => positionRank(playerPosition(p)),
    age: (p) => p.age,
    ovr: playerOverall,
    value: (p) => p.value ?? 0,
    salary: (p) => p.salary ?? 0,
    club: (p) => (p.clubId ? props.getClubName(p.clubId) : ''),
  },
  { initial: { key: 'ovr', order: 'desc' }, remember: props.name, ascendingFirst: ['position'] },
)
const page = usePartialList(sorted)

function ovrClass(ovr: number): string {
  if (ovr >= 85) return 'bg-primary/20 text-primary border border-primary/30'
  if (ovr >= 75) return 'bg-secondary/20 text-secondary border border-secondary/30'
  if (ovr >= 65) return 'bg-tertiary-container/20 text-tertiary-container border border-tertiary-container/30'
  return 'bg-surface-variant text-outline'
}
</script>
