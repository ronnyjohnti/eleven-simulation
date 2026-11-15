<template>
  <div class="bg-surface-container-lowest rounded-xl p-5 space-y-5 shadow-md border border-outline-variant/15">
    <!-- Header -->
    <div class="flex items-center justify-between">
      <div class="flex items-center gap-2.5">
        <span class="material-symbols-outlined text-primary text-[22px]">monitor_heart</span>
        <span class="font-headline-sm text-base text-on-surface">
          Prontidão &amp; Condição do Plantel
        </span>
      </div>
      <RouterLink
        :to="{ name: 'squad' }"
        class="font-label-xs text-xs text-secondary hover:underline flex items-center gap-0.5"
      >
        Elenco
        <span class="material-symbols-outlined text-[14px]">chevron_right</span>
      </RouterLink>
    </div>

    <!-- Radial Progress Rings -->
    <div class="grid grid-cols-2 gap-3">
      <!-- Energia Geral -->
      <div class="bg-surface-container-low rounded-xl p-3.5 flex items-center gap-3">
        <div class="relative w-14 h-14 flex items-center justify-center shrink-0">
          <svg class="w-14 h-14 -rotate-90" viewBox="0 0 56 56">
            <circle
              cx="28"
              cy="28"
              r="22"
              fill="transparent"
              stroke="#303542"
              stroke-width="5"
            />
            <circle
              cx="28"
              cy="28"
              r="22"
              fill="transparent"
              stroke="#75ff9e"
              stroke-width="5"
              stroke-linecap="round"
              :stroke-dasharray="CIRCUMFERENCE"
              :stroke-dashoffset="fitnessOffset"
            />
          </svg>
          <span class="absolute font-data-mono text-xs font-bold text-primary">
            {{ avgFitness }}%
          </span>
        </div>
        <div class="flex flex-col min-w-0">
          <span class="font-label-md text-xs text-on-surface truncate">Energia Geral</span>
          <span class="font-label-xs text-[10px] text-on-surface-variant">
            {{ fitnessStatus }}
          </span>
        </div>
      </div>

      <!-- Moral do Vestiário -->
      <div class="bg-surface-container-low rounded-xl p-3.5 flex items-center gap-3">
        <div class="relative w-14 h-14 flex items-center justify-center shrink-0">
          <svg class="w-14 h-14 -rotate-90" viewBox="0 0 56 56">
            <circle
              cx="28"
              cy="28"
              r="22"
              fill="transparent"
              stroke="#303542"
              stroke-width="5"
            />
            <circle
              cx="28"
              cy="28"
              r="22"
              fill="transparent"
              stroke="#8dcdff"
              stroke-width="5"
              stroke-linecap="round"
              :stroke-dasharray="CIRCUMFERENCE"
              :stroke-dashoffset="moraleOffset"
            />
          </svg>
          <span class="absolute font-data-mono text-xs font-bold text-secondary">
            {{ avgMorale }}%
          </span>
        </div>
        <div class="flex flex-col min-w-0">
          <span class="font-label-md text-xs text-on-surface truncate">Moral do Vestiário</span>
          <span class="font-label-xs text-[10px] text-on-surface-variant">
            {{ moraleStatus }}
          </span>
        </div>
      </div>
    </div>

    <!-- Destaques Médicos e Disciplinares -->
    <div class="space-y-2">
      <div class="flex items-center justify-between">
        <span class="font-label-xs text-[10px] text-outline uppercase tracking-wider">
          Destaques Médicos e Físicos
        </span>
        <span v-if="unavailableCount > 0" class="font-label-xs text-[10px] text-error font-semibold">
          {{ unavailableCount }} indisponível(is)
        </span>
      </div>

      <div v-if="highlightedPlayers.length === 0" class="py-4 text-center text-xs text-on-surface-variant">
        Plantel sem ocorrências médicas ou disciplinares.
      </div>

      <RouterLink
        v-for="item in highlightedPlayers"
        :key="item.player.id"
        :to="{ name: 'player', params: { id: item.player.id } }"
        class="flex items-center justify-between p-2.5 bg-surface-container-low hover:bg-surface-container rounded-lg transition-colors"
      >
        <div class="flex items-center gap-2.5 min-w-0">
          <div
            class="w-8 h-8 rounded bg-surface-container-high flex items-center justify-center font-data-mono text-xs font-bold shrink-0"
            :class="item.badgeColor"
          >
            {{ item.ovr }}
          </div>
          <div class="flex flex-col min-w-0">
            <span class="font-label-md text-xs text-on-surface truncate">
              {{ item.player.displayName || item.player.name }}
            </span>
            <span class="font-label-xs text-[10px] truncate" :class="item.subColor">
              {{ item.subtitle }}
            </span>
          </div>
        </div>

        <div class="flex items-center gap-2.5 shrink-0">
          <div class="flex items-center gap-1" :class="item.fitColor">
            <span class="material-symbols-outlined text-[15px]">
              {{ item.fitness >= 80 ? 'battery_charging_full' : 'battery_3_bar' }}
            </span>
            <span class="font-data-mono text-[11px]">{{ item.fitness }}%</span>
          </div>
          <span
            v-if="item.statusTag"
            class="px-1.5 py-0.5 rounded-[3px] font-label-xs text-[9px] font-bold"
            :class="item.statusTagClass"
          >
            {{ item.statusTag }}
          </span>
        </div>
      </RouterLink>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import type { Player } from '@eleven/shared-types'
import { calculatePlayerOverall, primaryPosition } from '@/utils/playerPositions'

interface Props {
  squad: Player[]
}

const props = defineProps<Props>()

const CIRCUMFERENCE = 2 * Math.PI * 22 // ~138.23

const avgFitness = computed(() => {
  if (props.squad.length === 0) return 0
  const total = props.squad.reduce((sum, p) => sum + (p.fitness ?? 80), 0)
  return Math.round(total / props.squad.length)
})

const avgMorale = computed(() => {
  if (props.squad.length === 0) return 0
  const total = props.squad.reduce((sum, p) => sum + (p.morale ?? 75), 0)
  return Math.round(total / props.squad.length)
})

const fitnessOffset = computed(() => CIRCUMFERENCE * (1 - avgFitness.value / 100))
const moraleOffset = computed(() => CIRCUMFERENCE * (1 - avgMorale.value / 100))

const fitnessStatus = computed(() => {
  if (avgFitness.value >= 85) return 'Excelente forma'
  if (avgFitness.value >= 72) return 'Forma estável'
  return 'Atenção à fadiga'
})

const moraleStatus = computed(() => {
  if (avgMorale.value >= 80) return 'Ambiente ótimo'
  if (avgMorale.value >= 60) return 'Clima equilibrado'
  return 'Pressão interna'
})

const unavailableCount = computed(
  () =>
    props.squad.filter(
      (p) => (p.injuryMatchesRemaining ?? 0) > 0 || (p.suspensionMatchesRemaining ?? 0) > 0,
    ).length,
)

const highlightedPlayers = computed(() => {
  // Prioritize injured, suspended, fatigued (<75), then highest OVR starters
  const scored = props.squad.map((p) => {
    const injured = p.injuryMatchesRemaining ?? 0
    const suspended = p.suspensionMatchesRemaining ?? 0
    const fitness = Math.round(p.fitness ?? 80)
    const ovr = calculatePlayerOverall(p)
    const pos = primaryPosition(p)

    let priority = ovr
    if (injured > 0) priority += 200
    if (suspended > 0) priority += 180
    if (fitness < 72) priority += 120

    let subtitle = `${pos} • Moral ${Math.round(p.morale ?? 75)}%`
    let subColor = 'text-on-surface-variant'
    let badgeColor = 'text-primary'
    let statusTag = ''
    let statusTagClass = ''

    if (injured > 0) {
      subtitle = `Lesionado • ${injured} jogo(s)`
      subColor = 'text-error'
      badgeColor = 'text-error'
      statusTag = 'DM'
      statusTagClass = 'bg-error/25 border border-error text-error'
    } else if (suspended > 0) {
      subtitle = `Suspenso • ${suspended} jogo(s)`
      subColor = 'text-error'
      badgeColor = 'text-error'
      statusTag = 'SUSP'
      statusTagClass = 'bg-error/25 border border-error text-error'
    } else if (fitness < 75) {
      subtitle = `${pos} • Alerta de fadiga`
      subColor = 'text-tertiary-container'
      badgeColor = 'text-tertiary-container'
      statusTag = 'FAD'
      statusTagClass = 'bg-tertiary-container/25 border border-tertiary-container text-tertiary-container'
    }

    const fitColor =
      fitness >= 80 ? 'text-primary' : fitness >= 68 ? 'text-tertiary-container' : 'text-error'

    return {
      player: p,
      ovr,
      fitness,
      priority,
      subtitle,
      subColor,
      badgeColor,
      fitColor,
      statusTag,
      statusTagClass,
    }
  })

  return scored.sort((a, b) => b.priority - a.priority).slice(0, 4)
})
</script>
