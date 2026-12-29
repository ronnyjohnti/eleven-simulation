<template>
  <section class="relative bg-surface-container-low border border-outline-variant rounded p-4 lg:p-6 overflow-hidden">
    <!-- Watermark Shirt Number Backdrop -->
    <div
      v-if="player.shirtNumber != null"
      class="absolute -right-6 -bottom-10 text-surface-container-high/40 select-none pointer-events-none font-display-lg text-[160px] font-bold tracking-tighter opacity-10"
      aria-hidden="true"
    >
      {{ player.shirtNumber }}
    </div>

    <div class="relative z-10 flex flex-col xl:flex-row xl:items-center justify-between gap-6">
      <!-- Player Identity cluster -->
      <div class="flex flex-col sm:flex-row items-start sm:items-center gap-5">
        <!-- Cutout / Avatar Container with Stencil Glow -->
        <div class="relative w-24 h-24 sm:w-28 sm:h-28 rounded bg-surface-container-high border-2 border-primary/60 p-1 shrink-0 shadow-[0_0_20px_rgba(0,230,118,0.15)] flex items-center justify-center">
          <PlayerPhoto :player-id="player.id" :name="player.name" :size="96" class="w-full h-full object-cover rounded" />
          <span class="absolute -top-2 -left-2 bg-primary-container text-on-primary font-data-mono font-bold text-label-xs px-2 py-0.5 rounded shadow">
            {{ shirtNumberText }}
          </span>
        </div>

        <!-- Name, badges, bio specs -->
        <div class="flex flex-col gap-1.5">
          <div class="flex flex-wrap items-center gap-2">
            <PositionBadge :position="primaryPos" size="sm" />
            <PositionBadge
              v-for="pos in secondaryPositions"
              :key="pos.code"
              :position="pos.code"
              size="xs"
            />
            <div class="flex items-center gap-1.5 px-2 py-0.5 rounded bg-surface-container-high text-secondary border border-secondary/30 text-label-xs font-label-xs">
              <ClubCrest :club="club" :club-id="player.clubId ?? ''" :size="16" />
              <span class="truncate max-w-[160px]">{{ club?.name ?? t(player.retired ? 'player.retired' : 'player.freeAgent') }}</span>
            </div>
            <div
              v-if="owner"
              class="flex items-center gap-1.5 px-2 py-0.5 rounded bg-secondary/10 text-secondary border border-secondary/30 text-label-xs font-label-xs"
            >
              <ClubCrest :club="owner" :club-id="owner.id" :size="16" />
              <span>{{ t('finances.wages.loans.borrowedFrom', { club: owner.name }) }}</span>
            </div>
          </div>

          <h1 class="text-headline-md lg:text-headline-lg font-headline-lg font-bold text-on-surface tracking-tight flex items-center gap-3">
            {{ player.name }}
          </h1>

          <!-- Bio specs row -->
          <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-body-sm font-body-sm text-on-surface-variant">
            <div class="flex items-center gap-1.5">
              <CountryFlag :country="player.nationality" size="small" />
              <span class="text-on-surface font-medium">{{ player.nationality }}</span>
            </div>
            <span class="text-outline">•</span>
            <div>
              <span class="text-outline">{{ t('squad.columns.age') }}:</span>
              <span class="text-on-surface font-medium ml-1">{{ player.age }} {{ t('player.yearsOld') }}</span>
            </div>
            <span class="text-outline">•</span>
            <div>
              <span class="text-outline">{{ t('player.dominantFoot') }}:</span>
              <span class="text-on-surface font-medium ml-1">{{ footText }}</span>
            </div>
          </div>

          <!-- Availability badges -->
          <div v-if="availabilityLabels.length || atRiskLabels.length" class="flex flex-wrap gap-2 mt-1" role="status">
            <span
              v-for="label in availabilityLabels"
              :key="label"
              class="px-2 py-0.5 rounded bg-error-container/30 border border-error/50 text-error text-label-xs font-label-xs font-semibold flex items-center gap-1"
            >
              <span class="material-symbols-outlined text-[14px]">warning</span>
              {{ label }}
            </span>
            <span
              v-for="label in atRiskLabels"
              :key="label"
              class="px-2 py-0.5 rounded bg-tertiary-container/15 border border-tertiary-container/50 text-tertiary-container text-label-xs font-label-xs font-semibold flex items-center gap-1"
            >
              <span class="material-symbols-outlined text-[14px]">style</span>
              {{ label }}
            </span>
          </div>
        </div>
      </div>

      <!-- Telemetry Status Pills & Readiness Gauges -->
      <div class="flex flex-wrap sm:flex-nowrap items-center gap-4 bg-surface-container p-4 rounded border border-outline-variant/80">
        <!-- Physical Condition Gauge -->
        <div class="flex items-center gap-3 pr-4 border-r border-outline-variant/60">
          <div class="relative w-12 h-12 flex items-center justify-center shrink-0">
            <svg class="w-12 h-12 transform -rotate-90" viewBox="0 0 36 36">
              <path
                class="text-surface-variant"
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                fill="none"
                stroke="currentColor"
                stroke-width="3.5"
              />
              <path
                :class="fitnessColorClass"
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                fill="none"
                stroke="currentColor"
                :stroke-dasharray="`${fitness}, 100`"
                stroke-linecap="round"
                stroke-width="3.5"
              />
            </svg>
            <span class="absolute text-data-mono font-data-mono text-label-xs font-bold text-on-surface">
              {{ fitness }}%
            </span>
          </div>
          <div class="flex flex-col">
            <span class="text-label-xs font-label-xs text-outline uppercase">{{ t('squad.columns.fitness') }}</span>
            <span class="text-body-sm font-semibold" :class="fitnessColorClass">{{ fitnessStatusLabel }}</span>
          </div>
        </div>

        <!-- Morale Gauge -->
        <div class="flex items-center gap-3 pr-4 border-r border-outline-variant/60">
          <div class="relative w-12 h-12 flex items-center justify-center shrink-0">
            <svg class="w-12 h-12 transform -rotate-90" viewBox="0 0 36 36">
              <path
                class="text-surface-variant"
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                fill="none"
                stroke="currentColor"
                stroke-width="3.5"
              />
              <path
                :class="moraleColorClass"
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                fill="none"
                stroke="currentColor"
                :stroke-dasharray="`${morale}, 100`"
                stroke-linecap="round"
                stroke-width="3.5"
              />
            </svg>
            <span class="absolute text-data-mono font-data-mono text-label-xs font-bold text-on-surface">
              {{ morale }}%
            </span>
          </div>
          <div class="flex flex-col">
            <span class="text-label-xs font-label-xs text-outline uppercase">{{ t('squad.columns.morale') }}</span>
            <span class="text-body-sm font-semibold" :class="moraleColorClass">{{ moraleStatusLabel }}</span>
          </div>
        </div>

        <!-- Overall Rating (OVR) -->
        <div class="flex flex-col justify-center items-center sm:items-start pl-1">
          <span class="text-label-xs font-label-xs text-outline uppercase">{{ t('player.overallRating') }}</span>
          <div class="flex items-center gap-1.5 mt-0.5">
            <span class="px-2.5 py-0.5 rounded font-headline-sm font-bold text-headline-sm" :class="ovrBadgeClass">
              {{ overall }}
            </span>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Club, Competition, Player } from '@eleven/shared-types'
import { getDisciplineRules, getSuspension, isOneYellowFromBan } from '@eleven/simulation-engine'
import competitionsRepo from '@/db/repositories/competitionsRepo'
import { useCalendarStore } from '@/stores/useCalendarStore'
import PlayerPhoto from '@/components/app/PlayerPhoto.vue'
import PositionBadge from '@/components/app/PositionBadge.vue'
import CountryFlag from '@/components/app/CountryFlag.vue'
import ClubCrest from '@/components/app/ClubCrest.vue'
import { calculatePlayerOverall } from '@/utils/playerPositions'

const props = defineProps<{
  player: Player
  club?: Club | null
  /** The club that lent him. */
  owner?: Club | null
}>()

const { t } = useI18n()
const calendarStore = useCalendarStore()

const shirtNumberText = computed(() =>
  props.player.shirtNumber != null ? `#${props.player.shirtNumber}` : '—',
)

const primaryPos = computed(() => props.player.positions[0]?.code ?? '—')

const secondaryPositions = computed(() => {
  if (!props.player.positions || props.player.positions.length <= 1) return []
  return props.player.positions.slice(1)
})

const footText = computed(() => {
  switch (props.player.dominantFoot) {
    case 'right':
      return t('player.footRight')
    case 'left':
      return t('player.footLeft')
    case 'both':
      return t('player.footBoth')
    default:
      return props.player.dominantFoot ?? '—'
  }
})

const competitions = ref<Competition[]>([])
onMounted(async () => {
  competitions.value = await competitionsRepo.getCurrentSeason()
})

const atRiskLabels = computed(() =>
  competitions.value.flatMap((competition) => {
    const nextMatch = calendarStore.upcomingMatches.find(
      (match) =>
        match.competitionId === competition.id &&
        (match.homeClubId === props.player.clubId || match.awayClubId === props.player.clubId),
    )
    if (!nextMatch) return []
    const rules = getDisciplineRules(competition.id, competition)
    if (!isOneYellowFromBan(props.player, competition.id, nextMatch.round, rules)) return []
    const count = props.player.discipline?.[competition.id]?.yellowCards ?? 0
    return [t('squad.oneYellowFromBanInCompetition', { competition: competition.name, count })]
  }),
)

const availabilityLabels = computed(() => {
  const labels: string[] = []
  if (props.player.injuryMatchesRemaining) {
    labels.push(t('squad.injuredForMatches', { count: props.player.injuryMatchesRemaining }))
  }
  for (const competition of competitions.value) {
    const count = getSuspension(props.player, competition.id)
    if (count > 0) {
      labels.push(t('squad.suspendedInCompetition', { competition: competition.name, count }))
    }
  }
  return labels
})

const overall = computed(() => Math.round(calculatePlayerOverall(props.player)))
const fitness = computed(() => Math.round(props.player.fitness ?? 100))
const morale = computed(() => Math.round(props.player.morale ?? 100))

const fitnessColorClass = computed(() => {
  if (fitness.value >= 85) return 'text-primary'
  if (fitness.value >= 70) return 'text-secondary'
  if (fitness.value >= 50) return 'text-tertiary-container'
  return 'text-error'
})

const fitnessStatusLabel = computed(() => {
  if (fitness.value >= 85) return t('player.fitStatus')
  if (fitness.value >= 70) return `${fitness.value}%`
  return `${fitness.value}%`
})

const moraleColorClass = computed(() => {
  if (morale.value >= 80) return 'text-primary'
  if (morale.value >= 65) return 'text-secondary'
  if (morale.value >= 50) return 'text-tertiary-container'
  return 'text-error'
})

const moraleStatusLabel = computed(() => {
  if (morale.value >= 80) return `${morale.value}%`
  return `${morale.value}%`
})

const ovrBadgeClass = computed(() => {
  if (overall.value >= 85) return 'bg-primary text-on-primary'
  if (overall.value >= 75) return 'bg-secondary text-on-secondary'
  if (overall.value >= 65) return 'bg-tertiary-container text-on-tertiary'
  return 'bg-surface-variant text-on-surface'
})
</script>
