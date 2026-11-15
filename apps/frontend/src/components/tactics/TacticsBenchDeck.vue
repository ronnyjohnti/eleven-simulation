<template>
  <section
    class="bg-surface-container-lowest rounded-2xl p-4 lg:p-5 space-y-3 shadow-lg border border-outline-variant/15 flex flex-col"
  >
    <!-- Header -->
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex items-center gap-2">
        <span class="material-symbols-outlined text-secondary text-[20px]">groups</span>
        <span class="font-headline-sm text-base text-on-surface">Elenco &amp; Escalação</span>
        <span class="px-2 py-0.5 rounded bg-primary/15 text-primary font-data-mono text-[11px] font-bold">
          {{ startersCount }}/11
        </span>
      </div>
      <span class="font-label-xs text-[11px] text-outline">
        Clique ou arraste para escalar / trocar
      </span>
    </div>

    <!-- Sortable Roster Table -->
    <div class="overflow-x-auto max-h-[600px] overflow-y-auto">
      <table class="w-full text-left text-xs">
        <thead class="sticky top-0 bg-surface-container-lowest z-10">
          <tr class="text-outline font-label-xs text-[10px] uppercase border-b border-outline-variant/20">
            <th
              v-for="col in columns"
              :key="col.key"
              class="py-2 px-1.5"
              :class="col.align === 'center' ? 'text-center' : col.align === 'right' ? 'text-right' : 'text-left'"
              :aria-sort="sortKey === col.key ? (sortDirection === 'asc' ? 'ascending' : 'descending') : 'none'"
            >
              <button
                type="button"
                class="inline-flex items-center gap-1 hover:text-on-surface transition-colors cursor-pointer uppercase"
                @click.stop="$emit('sort', col.key)"
              >
                <span>{{ col.label }}</span>
                <span class="text-[10px]" :class="sortKey === col.key ? 'text-primary' : 'opacity-40'">
                  {{ sortKey === col.key ? (sortDirection === 'asc' ? '↑' : '↓') : '↕' }}
                </span>
              </button>
            </th>
            <th class="py-2 px-1.5 text-right">Ação</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="player in players"
            :key="player.id"
            draggable="true"
            class="border-b border-outline-variant/10 transition-colors cursor-pointer select-none"
            :class="[
              selectedPlayerId === player.id
                ? 'bg-primary/20 text-on-surface'
                : lineupPositionMap[player.id]
                  ? 'bg-primary/5 hover:bg-primary/10 text-on-surface'
                  : 'hover:bg-surface-container-low text-on-surface-variant',
              isUnavailable(player) ? 'opacity-65' : '',
            ]"
            @click.stop="$emit('select-player', player.id)"
            @dragstart="onDragStart($event, player.id)"
            @mouseenter="$emit('hover-player', { playerId: player.id, x: $event.clientX, y: $event.clientY })"
            @mouseleave="$emit('leave-player')"
          >
            <td class="py-2 px-1.5 font-medium text-on-surface max-w-[150px] truncate">
              <div class="flex items-center gap-1.5">
                <span
                  v-if="lineupPositionMap[player.id]"
                  class="w-1.5 h-1.5 rounded-full bg-primary shrink-0"
                  title="Titular"
                />
                <span class="truncate">{{ player.displayName || player.name }}</span>
              </div>
            </td>
            <td class="py-2 px-1.5 text-center">
              <span
                class="px-1.5 py-0.5 rounded font-label-xs text-[10px] font-bold"
                :class="positionBadgeClass(<PositionCode>(lineupPositionMap[player.id] ?? primaryPosition(player)))"
              >
                {{ lineupPositionMap[player.id] ?? primaryPosition(player) }}
              </span>
            </td>
            <td class="py-2 px-1.5 text-center font-data-mono">{{ player.age }}</td>
            <td class="py-2 px-1.5 text-center font-data-mono font-bold text-primary">
              {{ calculatePlayerOverall(player) }}
            </td>
            <td
              class="py-2 px-1.5 text-center font-data-mono"
              :class="(player.fitness ?? 100) >= 80 ? 'text-primary' : 'text-tertiary-container'"
            >
              {{ Math.round(player.fitness ?? 100) }}%
            </td>
            <td class="py-2 px-1.5 text-center font-data-mono">{{ Math.round(player.morale ?? 75) }}%</td>
            <td class="py-2 px-1.5 text-center font-data-mono">{{ player.attributes.passing }}</td>
            <td class="py-2 px-1.5 text-center font-data-mono">{{ player.attributes.defending }}</td>
            <td class="py-2 px-1.5 text-right">
              <button
                type="button"
                class="p-1 rounded hover:bg-surface-container-highest text-on-surface-variant hover:text-secondary transition-colors cursor-pointer"
                title="Inspecionar jogador"
                @click.stop="$emit('inspect-player', { playerId: player.id, x: $event.clientX, y: $event.clientY })"
              >
                <span class="material-symbols-outlined text-[16px]">info</span>
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { Player, PositionCode } from '@eleven/shared-types'
import { calculatePlayerOverall, primaryPosition } from '@/utils/playerPositions'

export type RosterSortKey =
  | 'name'
  | 'position'
  | 'age'
  | 'overall'
  | 'fitness'
  | 'morale'
  | 'passing'
  | 'defending'

interface Props {
  players: Player[]
  selectedPlayerId: string
  lineupPositionMap: Record<string, PositionCode>
  sortKey: RosterSortKey
  sortDirection: 'asc' | 'desc'
}

const props = defineProps<Props>()

defineEmits<{
  (e: 'select-player', playerId: string): void
  (e: 'sort', key: RosterSortKey): void
  (e: 'hover-player', payload: { playerId: string; x: number; y: number }): void
  (e: 'leave-player'): void
  (e: 'inspect-player', payload: { playerId: string; x: number; y: number }): void
}>()

const columns: Array<{ key: RosterSortKey; label: string; align?: 'left' | 'center' | 'right' }> = [
  { key: 'name', label: 'Jogador', align: 'left' },
  { key: 'position', label: 'Pos.', align: 'center' },
  { key: 'age', label: 'Id.', align: 'center' },
  { key: 'overall', label: 'OVR', align: 'center' },
  { key: 'fitness', label: 'Cond.', align: 'center' },
  { key: 'morale', label: 'Moral', align: 'center' },
  { key: 'passing', label: 'PAS', align: 'center' },
  { key: 'defending', label: 'DEF', align: 'center' },
]

const startersCount = computed(() => Object.keys(props.lineupPositionMap).length)

function isUnavailable(player: Player): boolean {
  return (player.injuryMatchesRemaining ?? 0) > 0 || (player.suspensionMatchesRemaining ?? 0) > 0
}

function positionBadgeClass(pos: PositionCode): string {
  if (pos === 'GK') return 'bg-tertiary-container/20 text-tertiary-container'
  if (['CB', 'LB', 'RB', 'LWB', 'RWB'].includes(pos)) return 'bg-secondary/20 text-secondary'
  if (['ST', 'CF', 'LW', 'RW'].includes(pos)) return 'bg-error/20 text-error'
  return 'bg-primary/20 text-primary'
}

function onDragStart(event: DragEvent, playerId: string) {
  event.dataTransfer?.setData('text/plain', playerId)
}
</script>
primaryPos