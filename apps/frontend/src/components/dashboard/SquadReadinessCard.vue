<template>
  <div class="bg-surface-container-lowest rounded-xl p-5 space-y-5 shadow-md border border-outline-variant/15">
    <!-- Header -->
    <div class="flex items-center justify-between">
      <div class="flex items-center gap-2.5">
        <span class="material-symbols-outlined text-primary text-[22px]">monitor_heart</span>
        <span class="font-headline-sm text-base text-on-surface">
          {{ t('dashboard.squadReadiness.title') }}
        </span>
      </div>
      <RouterLink
        :to="{ name: 'squad' }"
        class="font-label-xs text-xs text-secondary hover:underline flex items-center gap-0.5"
      >
        {{ t('dashboard.squadReadiness.squadLink') }}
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
              stroke="var(--color-surface-container-highest)"
              stroke-width="5"
            />
            <circle
              cx="28"
              cy="28"
              r="22"
              fill="transparent"
              stroke="var(--color-primary)"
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
          <span class="font-label-md text-xs text-on-surface truncate">{{ t('dashboard.squadReadiness.overallEnergy') }}</span>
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
              stroke="var(--color-surface-container-highest)"
              stroke-width="5"
            />
            <circle
              cx="28"
              cy="28"
              r="22"
              fill="transparent"
              stroke="var(--color-secondary)"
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
          <span class="font-label-md text-xs text-on-surface truncate">{{ t('dashboard.squadReadiness.lockerRoomMorale') }}</span>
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
          {{ t('dashboard.squadReadiness.medicalHighlights') }}
        </span>
        <span v-if="unavailableCount > 0" class="font-label-xs text-[10px] text-error font-semibold">
          {{ t('dashboard.squadReadiness.unavailableCount', { count: unavailableCount }, unavailableCount) }}
        </span>
      </div>

      <div v-if="highlightedPlayers.length === 0" class="py-4 text-center text-xs text-on-surface-variant">
        {{ t('dashboard.squadReadiness.noIssues') }}
      </div>

      <RouterLink
        v-for="item in highlightedPlayers"
        :key="item.player.id"
        :to="{ name: 'player', params: { id: item.player.id } }"
        class="flex items-center justify-between p-2.5 bg-surface-container-low hover:bg-surface-container rounded-lg transition-colors"
      >
        <div class="flex items-center gap-2.5 min-w-0">
          <div
            class="px-2 py-1 rounded-lg bg-surface-container-high flex items-center justify-center font-data-mono text-xs font-bold shrink-0 min-w-[42px]"
            :class="item.badgeColor"
          >
            {{ item.fitness }}%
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
import { useNextMatchDiscipline } from '@/composables/useNextMatchDiscipline'
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { Player } from '@eleven/shared-types'
import { calculatePlayerOverall, primaryPosition } from '@/utils/playerPositions'

interface Props {
  squad: Player[]
}

const props = defineProps<Props>()

const { t } = useI18n()

const CIRCUMFERENCE = 2 * Math.PI * 22 // ~138.23

const { suspensionOf, yellowCardsOf, isAtRisk, isUnavailable } = useNextMatchDiscipline()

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
  if (avgFitness.value >= 85) return t('dashboard.squadReadiness.excellentFitness')
  if (avgFitness.value >= 72) return t('dashboard.squadReadiness.stableFitness')
  return t('dashboard.squadReadiness.fatigueWarning')
})

const moraleStatus = computed(() => {
  if (avgMorale.value >= 80) return t('dashboard.squadReadiness.greatAtmosphere')
  if (avgMorale.value >= 60) return t('dashboard.squadReadiness.balancedAtmosphere')
  return t('dashboard.squadReadiness.internalPressure')
})

const unavailableCount = computed(
  () => props.squad.filter(isUnavailable).length,
)

const highlightedPlayers = computed(() => {
  // Prioritize injured, suspended, then most fatigued (lowest fitness)
  const scored = props.squad.map((p) => {
    const injured = p.injuryMatchesRemaining ?? 0
    const suspended = suspensionOf(p)
    const atRisk = isAtRisk(p)
    const fitness = Math.round(p.fitness ?? 80)
    const ovr = calculatePlayerOverall(p)
    const pos = primaryPosition(p)

    // Higher priority = worse physical condition / fatigue
    let priority = (100 - fitness) * 2
    if (injured > 0) priority += 500
    if (suspended > 0) priority += 400
    else if (atRisk) priority += 300
    if (fitness < 75) priority += 200

    let subtitle = `${pos} • ${fitness < 75 ? t('dashboard.squadReadiness.fatigueAlert', { pos }) : t('dashboard.squadReadiness.stableFitness')}`
    let subColor = 'text-on-surface-variant'
    let badgeColor = fitness >= 80 ? 'text-primary bg-primary/15' : fitness >= 70 ? 'text-tertiary-container bg-tertiary-container/15' : 'text-error bg-error/15'
    let statusTag = ''
    let statusTagClass = ''

    if (injured > 0) {
      subtitle = t('dashboard.squadReadiness.injuredLabel', { count: injured })
      subColor = 'text-error'
      badgeColor = 'text-error bg-error/20 border border-error/40'
      statusTag = t('dashboard.squadReadiness.dmTag')
      statusTagClass = 'bg-error/25 border border-error text-error'
    } else if (suspended > 0) {
      subtitle = t('dashboard.squadReadiness.suspendedLabel', { count: suspended })
      subColor = 'text-error'
      badgeColor = 'text-error bg-error/20 border border-error/40'
      statusTag = t('dashboard.squadReadiness.suspTag')
      statusTagClass = 'bg-error/25 border border-error text-error'
    } else if (atRisk) {
      subtitle = t('dashboard.squadReadiness.oneYellowFromBanLabel', { count: yellowCardsOf(p) })
      subColor = 'text-tertiary-container'
      statusTag = t('dashboard.squadReadiness.oneYellowFromBanTag')
      statusTagClass = 'bg-tertiary-container/25 border border-tertiary-container text-tertiary-container'
    } else if (fitness < 75) {
      subtitle = t('dashboard.squadReadiness.fatigueAlert', { pos })
      subColor = 'text-tertiary-container'
      badgeColor = 'text-tertiary-container bg-tertiary-container/20 border border-tertiary-container/40'
      statusTag = t('dashboard.squadReadiness.fadTag')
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
