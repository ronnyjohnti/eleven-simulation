<template>
  <div class="bg-surface-container-lowest rounded-xl p-5 space-y-4 shadow-md border border-outline-variant/15">
    <!-- Header -->
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex items-center gap-2.5">
        <span class="material-symbols-outlined text-primary text-[22px]">schema</span>
        <span class="font-headline-sm text-base text-on-surface">
          {{ t('dashboard.tacticalOverview.activeFormation', { formation: tactics.formation }) }}
        </span>
        <span
          class="px-2 py-0.5 rounded bg-primary/15 text-primary font-label-xs text-[10px] font-bold uppercase"
        >
          {{ styleLabel }}
        </span>
      </div>
      <div class="flex items-center gap-2">
        <div class="hidden sm:flex items-center gap-1 bg-surface-container-low p-1 rounded-lg">
          <button
            v-for="fmt in formations"
            :key="fmt"
            type="button"
            :disabled="!isReady"
            class="px-2 py-1 rounded text-[11px] font-data-mono font-bold transition-colors cursor-pointer"
            :class="
              tactics.formation === fmt
                ? 'bg-primary text-on-primary'
                : 'text-on-surface-variant hover:text-on-surface'
            "
            @click="$emit('change-formation', fmt)"
          >
            {{ fmt }}
          </button>
        </div>
        <RouterLink
          :to="{ name: 'tactics' }"
          class="px-3 py-1.5 rounded-lg bg-surface-container-high hover:bg-surface-bright text-on-surface font-label-md text-xs transition-colors flex items-center gap-1"
        >
          <span class="material-symbols-outlined text-[15px]">tune</span>
          {{ t('dashboard.tacticalOverview.edit') }}
        </RouterLink>
      </div>
    </div>

    <!-- 2D Tactical Pitch -->
    <div
      class="tactical-pitch-bg rounded-xl border border-outline-variant/25 h-72 w-full relative overflow-hidden p-4 select-none"
    >
      <!-- SVG Pitch Markings -->
      <svg
        class="absolute inset-0 w-full h-full opacity-20 pointer-events-none"
        preserveAspectRatio="none"
        viewBox="0 0 800 400"
      >
        <rect fill="none" height="380" stroke="#75ff9e" stroke-width="2" width="760" x="20" y="10" />
        <line stroke="#75ff9e" stroke-width="2" x1="400" x2="400" y1="10" y2="390" />
        <circle cx="400" cy="200" fill="none" r="52" stroke="#75ff9e" stroke-width="2" />
        <circle cx="400" cy="200" fill="#75ff9e" r="4" />
        <rect fill="none" height="180" stroke="#75ff9e" stroke-width="2" width="110" x="20" y="110" />
        <rect fill="none" height="180" stroke="#75ff9e" stroke-width="2" width="110" x="670" y="110" />
        <rect fill="none" height="80" stroke="#75ff9e" stroke-width="1.5" width="40" x="20" y="160" />
        <rect fill="none" height="80" stroke="#75ff9e" stroke-width="1.5" width="40" x="740" y="160" />
      </svg>

      <!-- Starters positioned across pitch (Left GK -> Right Attack) -->
      <div
        v-for="node in pitchNodes"
        :key="node.id"
        class="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center group"
        :style="{ left: `${node.x}%`, top: `${node.y}%` }"
      >
        <div
          class="w-9 h-9 rounded-full bg-surface-container-highest border-2 flex items-center justify-center font-data-mono text-[11px] font-bold shadow-md transition-transform group-hover:scale-110"
          :class="node.borderClass"
        >
          {{ node.ovr }}
        </div>
        <span
          class="mt-1 px-1.5 py-0.5 rounded bg-surface-container-lowest/90 font-label-xs text-[10px] text-on-surface whitespace-nowrap shadow"
        >
          {{ node.shortName }}
        </span>
      </div>

      <div
        v-if="pitchNodes.length === 0"
        class="h-full flex items-center justify-center text-on-surface-variant text-sm"
      >
        {{ t('dashboard.tacticalOverview.noLineup') }}
      </div>
    </div>

    <!-- 3 Tactical KPI Cards -->
    <div class="grid grid-cols-3 gap-3">
      <div class="bg-surface-container-low rounded-lg p-3 flex flex-col justify-between">
        <span class="font-label-xs text-[10px] text-outline uppercase tracking-wider">{{ t('dashboard.tacticalOverview.xiStrength') }}</span>
        <div class="flex items-baseline gap-2 mt-1">
          <span class="font-data-mono text-xl font-bold text-primary">{{ avgOverall }}</span>
          <span class="font-label-xs text-[10px] text-on-surface-variant">{{ t('dashboard.tacticalOverview.avgOvr') }}</span>
        </div>
      </div>
      <div class="bg-surface-container-low rounded-lg p-3 flex flex-col justify-between">
        <span class="font-label-xs text-[10px] text-outline uppercase tracking-wider">{{ t('dashboard.tacticalOverview.xiCondition') }}</span>
        <div class="flex items-baseline gap-2 mt-1">
          <span class="font-data-mono text-xl font-bold text-secondary">{{ avgFitness }}%</span>
          <span class="font-label-xs text-[10px] text-on-surface-variant">{{ t('dashboard.tacticalOverview.energy') }}</span>
        </div>
      </div>
      <div class="bg-surface-container-low rounded-lg p-3 flex flex-col justify-between">
        <span class="font-label-xs text-[10px] text-outline uppercase tracking-wider">{{ t('dashboard.tacticalOverview.instruction') }}</span>
        <div class="flex items-baseline gap-2 mt-1">
          <span class="font-data-mono text-sm font-bold text-tertiary-container truncate">
            {{ primaryInstructionLabel }}
          </span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useNextMatchDiscipline } from '@/composables/useNextMatchDiscipline'
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { buildTactics } from '@eleven/simulation-engine'
import type { Player, PositionCode, TacticalSetup } from '@eleven/shared-types'
import { calculatePlayerOverall } from '@/utils/playerPositions'

interface Props {
  tactics: TacticalSetup
  isReady: boolean
  squad: Player[]
}

const props = defineProps<Props>()

defineEmits<{
  (e: 'change-formation', formation: TacticalSetup['formation']): void
}>()

const { t } = useI18n()

const formations: TacticalSetup['formation'][] = ['4-3-3', '4-4-2', '4-2-3-1', '3-5-2', '5-4-1']

const styleLabel = computed(() => {
  const key = `tactics.styles.${props.tactics.style}`
  const val = t(key)
  return val !== key ? val : props.tactics.style
})

const primaryInstructionLabel = computed(() => {
  const first = props.tactics.instructions[0]
  if (!first) return t('dashboard.tacticalOverview.defaultInstruction')
  const key = `tactics.instructionsList.${first}`
  const val = t(key)
  return val !== key ? val : first
})

// Coordinates on horizontal pitch (x: 8=GK to 88=ST, y: 15..85)
const POSITION_COORDS: Record<PositionCode, { x: number; y: number }> = {
  GK: { x: 8, y: 50 },
  LB: { x: 26, y: 18 },
  LWB: { x: 34, y: 16 },
  CB: { x: 24, y: 50 },
  RB: { x: 26, y: 82 },
  RWB: { x: 34, y: 84 },
  CDM: { x: 42, y: 50 },
  LM: { x: 54, y: 18 },
  CM: { x: 54, y: 50 },
  RM: { x: 54, y: 82 },
  CAM: { x: 68, y: 50 },
  LW: { x: 78, y: 20 },
  RW: { x: 78, y: 80 },
  CF: { x: 84, y: 50 },
  ST: { x: 88, y: 50 },
}

const { isUnavailable } = useNextMatchDiscipline()

const playerMap = computed(() => new Map(props.squad.map((p) => [p.id, p])))

const starters = computed(() => {
  if (props.tactics.lineup.length > 0) {
    return props.tactics.lineup
      .map((entry) => {
        const player = entry.playerId ? playerMap.value.get(entry.playerId) : undefined
        return player ? { player, pos: entry.position } : null
      })
      .filter((x): x is { player: Player; pos: PositionCode } => x !== null)
      .slice(0, 11)
  }
  // Without a saved lineup, show the same team the engine will field
  const available = props.squad.filter((player) => !isUnavailable(player))
  if (available.length < 11) return []
  return buildTactics(available, props.tactics.formation).lineup.flatMap((entry) =>
    entry.player ? [{ player: entry.player, pos: entry.position as PositionCode }] : [],
  )
})

const pitchNodes = computed(() => {
  // Group identical positions slightly apart vertically so CBs/CMs/STs never overlap
  const counts: Record<string, number> = {}
  const totals: Record<string, number> = {}
  for (const item of starters.value) {
    totals[item.pos] = (totals[item.pos] ?? 0) + 1
  }

  return starters.value.map(({ player, pos }) => {
    const idx = counts[pos] ?? 0
    counts[pos] = idx + 1
    const total = totals[pos] ?? 1
    const base = POSITION_COORDS[pos] ?? { x: 50, y: 50 }
    let y = base.y
    if (total === 2) {
      y = base.y + (idx === 0 ? -15 : 15)
    } else if (total === 3) {
      y = base.y + (idx === 0 ? -24 : idx === 1 ? 0 : 24)
    }

    const fit = player.fitness ?? 85
    const borderClass =
      fit >= 80
        ? 'border-primary text-on-surface'
        : fit >= 65
          ? 'border-tertiary-container text-tertiary-container'
          : 'border-error text-error'

    const rawName = player.displayName || player.name
    const parts = rawName.trim().split(/\s+/)
    const shortName = parts.length > 1 ? parts[parts.length - 1] : parts[0]

    return {
      id: player.id,
      x: base.x,
      y: Math.max(14, Math.min(86, y)),
      ovr: calculatePlayerOverall(player),
      shortName,
      borderClass,
    }
  })
})

const avgOverall = computed(() => {
  if (starters.value.length === 0) return 0
  const sum = starters.value.reduce((acc, s) => acc + calculatePlayerOverall(s.player), 0)
  return Math.round(sum / starters.value.length)
})

const avgFitness = computed(() => {
  if (starters.value.length === 0) return 0
  const sum = starters.value.reduce((acc, s) => acc + (s.player.fitness ?? 80), 0)
  return Math.round(sum / starters.value.length)
})
</script>
