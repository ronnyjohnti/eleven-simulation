<template>
  <div class="bg-surface-container-low border border-outline-variant rounded p-4 lg:p-6 flex flex-col gap-4">
    <div class="flex items-center justify-between pb-3 border-b border-outline-variant/60">
      <h2 class="text-headline-sm font-headline-sm text-on-surface font-bold flex items-center gap-2">
        <span class="material-symbols-outlined text-secondary text-[20px]">sports_and_outdoors</span>
        {{ t('player.positionVersatility') }}
      </h2>
      <span class="text-label-xs font-label-xs text-outline">
        {{ positions.length }} {{ t('squad.columns.position') }}
      </span>
    </div>

    <!-- Mini Pitch Graphic -->
    <div class="relative w-full h-56 rounded bg-[#0E1A16] border border-[#1F4032] overflow-hidden flex items-center justify-center select-none">
      <!-- Pitch lines SVG -->
      <svg class="absolute inset-0 w-full h-full pointer-events-none stroke-[#1F4032]" fill="none" stroke-width="1.5">
        <!-- Pitch Outline -->
        <rect x="10" y="10" width="calc(100% - 20px)" height="calc(100% - 20px)" rx="2" />
        <!-- Halfway Line -->
        <line x1="50%" y1="10" x2="50%" y2="calc(100% - 10px)" />
        <!-- Center Circle -->
        <circle cx="50%" cy="50%" r="30" />
        <!-- Penalty Areas (Left / Defense) -->
        <rect x="10" y="26%" width="38" height="48%" />
        <!-- Penalty Areas (Right / Attack) -->
        <rect x="calc(100% - 48px)" y="26%" width="38" height="48%" />
      </svg>

      <!-- Position Nodes Discs -->
      <div
        v-for="pos in resolvedPositions"
        :key="pos.code"
        class="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center z-10 transition-transform hover:scale-110"
        :style="{ left: pos.x + '%', top: pos.y + '%' }"
      >
        <div
          class="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-surface-dim border-2 flex items-center justify-center shadow-md"
          :class="pos.borderClass"
        >
          <span class="text-data-mono font-data-mono font-bold text-[10px] sm:text-label-xs" :class="pos.textClass">
            {{ pos.code }}
          </span>
        </div>
        <span
          class="mt-0.5 px-1.5 py-0.2 rounded bg-surface-container border text-[9px] font-bold tracking-tight"
          :class="[pos.badgeBorderClass, pos.textClass]"
        >
          {{ pos.familiarityLabel }}
        </span>
      </div>
    </div>

    <!-- Positional Familiarity List -->
    <div class="flex flex-col gap-2 pt-1">
      <div
        v-for="pos in positions"
        :key="pos.code"
        class="flex items-center justify-between p-2 rounded bg-surface-container border border-outline-variant/60"
      >
        <div class="flex items-center gap-2">
          <PositionBadge :position="pos.code" size="xs" />
          <span v-if="pos.familiarity >= 95" class="text-label-xs text-primary font-bold">
            {{ t('player.naturalPosition') }}
          </span>
        </div>
        <div class="flex items-center gap-2">
          <div class="w-20 sm:w-28 bg-surface-container-high h-2 rounded overflow-hidden">
            <div
              class="h-full rounded"
              :style="{
                width: `${Math.min(100, Math.max(5, pos.familiarity))}%`,
                backgroundColor: positionColor(pos.code),
              }"
            />
          </div>
          <span class="text-data-mono font-data-mono font-bold text-label-xs w-9 text-right text-on-surface">
            {{ Math.round(pos.familiarity) }}%
          </span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { PlayerPosition, PositionCode } from '@eleven/shared-types'
import PositionBadge from '@/components/app/PositionBadge.vue'

const props = defineProps<{
  positions: PlayerPosition[]
}>()

const { t } = useI18n()

// Coordinate mappings for 4-3-3 / pitch quadrants
const COORDS: Record<PositionCode, { x: number; y: number }> = {
  GK: { x: 14, y: 50 },
  CB: { x: 28, y: 50 },
  LB: { x: 28, y: 22 },
  RB: { x: 28, y: 78 },
  LWB: { x: 38, y: 18 },
  RWB: { x: 38, y: 82 },
  CDM: { x: 44, y: 50 },
  CM: { x: 56, y: 50 },
  LM: { x: 56, y: 22 },
  RM: { x: 56, y: 78 },
  CAM: { x: 68, y: 50 },
  LW: { x: 78, y: 22 },
  RW: { x: 78, y: 78 },
  CF: { x: 80, y: 50 },
  ST: { x: 86, y: 50 },
}

function quadrant(pos: string): 'gk' | 'def' | 'mid' | 'att' {
  const p = (pos || '').toUpperCase().trim()
  if (p === 'GK') return 'gk'
  if (['CB', 'LB', 'RB', 'LWB', 'RWB'].includes(p)) return 'def'
  if (['CDM', 'CM', 'CAM', 'LM', 'RM'].includes(p)) return 'mid'
  return 'att'
}

function positionColor(pos: string): string {
  const q = quadrant(pos)
  switch (q) {
    case 'gk':
      return 'var(--color-position-goalkeeper, #f97316)'
    case 'def':
      return 'var(--color-position-defense, #3b82f6)'
    case 'mid':
      return 'var(--color-position-midfield, #22c55e)'
    case 'att':
      return 'var(--color-position-attack, #ef4444)'
  }
}

const resolvedPositions = computed(() => {
  return props.positions.map((pos) => {
    const coords = COORDS[pos.code] ?? { x: 50, y: 50 }
    const q = quadrant(pos.code)
    let borderClass = 'border-position-midfield'
    let textClass = 'text-position-midfield'
    let badgeBorderClass = 'border-position-midfield/40'

    if (q === 'gk') {
      borderClass = 'border-position-goalkeeper'
      textClass = 'text-position-goalkeeper'
      badgeBorderClass = 'border-position-goalkeeper/40'
    } else if (q === 'def') {
      borderClass = 'border-position-defense'
      textClass = 'text-position-defense'
      badgeBorderClass = 'border-position-defense/40'
    } else if (q === 'att') {
      borderClass = 'border-position-attack'
      textClass = 'text-position-attack'
      badgeBorderClass = 'border-position-attack/40'
    }

    const fam = Math.round(pos.familiarity ?? 100)
    const familiarityLabel = fam >= 95 ? `${fam}% Nat` : `${fam}%`

    return {
      code: pos.code,
      x: coords.x,
      y: coords.y,
      familiarity: fam,
      familiarityLabel,
      borderClass,
      textClass,
      badgeBorderClass,
    }
  })
})
</script>

<style scoped>
.border-position-goalkeeper {
  border-color: var(--color-position-goalkeeper, #f97316);
}
.text-position-goalkeeper {
  color: color-mix(in srgb, var(--color-position-goalkeeper, #f97316) var(--position-text-strength), black);
}
.border-position-goalkeeper\/40 {
  border-color: color-mix(in srgb, var(--color-position-goalkeeper, #f97316) 40%, transparent);
}

.border-position-defense {
  border-color: var(--color-position-defense, #3b82f6);
}
.text-position-defense {
  color: color-mix(in srgb, var(--color-position-defense, #3b82f6) var(--position-text-strength), black);
}
.border-position-defense\/40 {
  border-color: color-mix(in srgb, var(--color-position-defense, #3b82f6) 40%, transparent);
}

.border-position-midfield {
  border-color: var(--color-position-midfield, #22c55e);
}
.text-position-midfield {
  color: color-mix(in srgb, var(--color-position-midfield, #22c55e) var(--position-text-strength), black);
}
.border-position-midfield\/40 {
  border-color: color-mix(in srgb, var(--color-position-midfield, #22c55e) 40%, transparent);
}

.border-position-attack {
  border-color: var(--color-position-attack, #ef4444);
}
.text-position-attack {
  color: color-mix(in srgb, var(--color-position-attack, #ef4444) var(--position-text-strength), black);
}
.border-position-attack\/40 {
  border-color: color-mix(in srgb, var(--color-position-attack, #ef4444) 40%, transparent);
}
</style>
