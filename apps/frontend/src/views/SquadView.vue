<template>
  <div class="flex flex-col w-full text-on-surface">
    <div class="p-4 lg:p-8 flex flex-col gap-6">
      <!-- Header -->
      <SquadHeader
        :season-label="currentSeasonLabel"
        :count="players.length"
        @assign-numbers="showNumberModal = true"
        @define-training="router.push({ name: 'training' })"
        @toggle-filters="showAdvancedFilters = !showAdvancedFilters"
        @download-report="downloadSquadSummary"
      />

      <!-- Advanced Filters Section -->
      <SquadAdvancedFilters
        v-if="showAdvancedFilters"
        v-model="advancedFilters"
        :total-count="players.length"
        :filtered-count="filteredPlayers.length"
      />

      <!-- KPI Summary Cards -->
      <SquadKpiCards
        :total-wages-monthly="totalWagesMonthly"
        :total-squad-market-value="totalSquadMarketValue"
        :average-age="averageAge"
        :global-fitness-average="globalFitnessAverage"
        :fit-count="fitCount"
        :alert-count="alertCount"
        :injured-count="injuredCount"
      />

      <!-- Main High-Density Table Component -->
      <SquadTable
        :players="filteredPlayers"
        :next-opponent-club="nextOpponentClub"
        :next-match-is-away="nextMatchIsAway"
        @assign-numbers="showNumberModal = true"
        @apply-collective-rest="applyCollectiveRest"
        @apply-team-meeting="applyTeamMeeting"
        @apply-medical-review="applyMedicalReview"
      />

      <!-- Squad Number Assignment Modal -->
      <SquadNumberModal
        :is-open="showNumberModal"
        :players="players"
        @close="showNumberModal = false"
        @saved="onNumbersSaved"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useSaveStore } from '@/stores/useSaveStore'
import { useCurrentSeasonLabel } from '@/composables/useCurrentSeasonLabel'
import { useTrainingStore } from '@/stores/useTrainingStore'
import type { Club, Match, Player } from '@eleven/shared-types'
import playersRepo from '@/db/repositories/playersRepo'
import matchesRepo from '@/db/repositories/matchesRepo'
import clubsRepo from '@/db/repositories/clubsRepo'
import SquadHeader from '@/components/squad/SquadHeader.vue'
import SquadKpiCards from '@/components/squad/SquadKpiCards.vue'
import SquadTable from '@/components/squad/SquadTable.vue'
import SquadAdvancedFilters, { type SquadFiltersState } from '@/components/squad/SquadAdvancedFilters.vue'
import SquadNumberModal from '@/components/squad/SquadNumberModal.vue'
import { calculatePlayerOverall, primaryPosition } from '@/utils/playerPositions'
import { errorText, toMonthlyWage } from '@/utils/gameText'

const router = useRouter()
const saveStore = useSaveStore()
const trainingStore = useTrainingStore()

const players = ref<Player[]>([])
const loading = ref(true)
const loadError = ref('')
const showAdvancedFilters = ref(false)
const showNumberModal = ref(false)

const advancedFilters = ref<SquadFiltersState>({
  minAge: 15,
  maxAge: 45,
  minOverall: 40,
  foot: 'all',
  condition: 'all',
  contract: 'all',
})

const nextMatch = ref<Match | null>(null)
const nextOpponentClub = ref<Club | null>(null)
const nextMatchIsAway = ref(false)

const playerClubId = computed(() => saveStore.currentSave?.playerClubId ?? null)
const currentSeasonLabel = useCurrentSeasonLabel()

// KPI Calculations
const totalWagesMonthly = computed(() =>
  toMonthlyWage(players.value.reduce((acc, p) => acc + p.salary, 0)),
)

const totalSquadMarketValue = computed(() =>
  players.value.reduce((acc, p) => acc + (p.value ?? 1000000), 0),
)

const averageAge = computed(() => {
  if (players.value.length === 0) return '25.0'
  const total = players.value.reduce((acc, p) => acc + p.age, 0)
  return (total / players.value.length).toFixed(1)
})

const globalFitnessAverage = computed(() => {
  if (players.value.length === 0) return 90
  const total = players.value.reduce((acc, p) => acc + p.fitness, 0)
  return Math.round(total / players.value.length)
})

const fitCount = computed(() => players.value.filter((p) => p.fitness >= 85 && !p.injuryMatchesRemaining).length)
const alertCount = computed(() => players.value.filter((p) => p.fitness < 85 && p.fitness >= 70 && !p.injuryMatchesRemaining).length)
const injuredCount = computed(() => players.value.filter((p) => p.injuryMatchesRemaining || p.fitness < 70).length)

// Filtered Players computed
const filteredPlayers = computed(() => {
  return players.value.filter((p) => {
    if (p.age < advancedFilters.value.minAge || p.age > advancedFilters.value.maxAge) return false
    if (calculatePlayerOverall(p) < advancedFilters.value.minOverall) return false
    if (advancedFilters.value.foot !== 'all') {
      const pFoot = p.dominantFoot || 'right'
      if (pFoot !== advancedFilters.value.foot) return false
    }
    if (advancedFilters.value.condition !== 'all') {
      if (advancedFilters.value.condition === 'fit') {
        if (p.fitness < 85 || p.injuryMatchesRemaining) return false
      } else if (advancedFilters.value.condition === 'alert') {
        if (p.fitness >= 85 || p.fitness < 70 || p.injuryMatchesRemaining) return false
      } else if (advancedFilters.value.condition === 'injured') {
        if (p.fitness >= 70 && !p.injuryMatchesRemaining) return false
      }
    }
    return true
  })
})

function onNumbersSaved(updatedPlayers: Player[]): void {
  players.value = [...updatedPlayers]
}

// Batch Actions
async function applyCollectiveRest(): Promise<void> {
  for (const p of players.value) {
    const updatedFitness = Math.min(100, Math.round(p.fitness + 5))
    await playersRepo.update(p.id, { fitness: updatedFitness })
    p.fitness = updatedFitness
  }
}

async function applyTeamMeeting(): Promise<void> {
  for (const p of players.value) {
    const updatedMorale = Math.min(100, Math.round(p.morale + 5))
    await playersRepo.update(p.id, { morale: updatedMorale })
    p.morale = updatedMorale
  }
}

async function applyMedicalReview(): Promise<void> {
  for (const p of players.value) {
    if (p.injuryMatchesRemaining && p.injuryMatchesRemaining > 1) {
      const reduced = p.injuryMatchesRemaining - 1
      await playersRepo.update(p.id, { injuryMatchesRemaining: reduced })
      p.injuryMatchesRemaining = reduced
    }
  }
}

function downloadSquadSummary(): void {
  const content = players.value
    .map((p) => `${p.shirtNumber ?? '-'}\t${p.name}\t${primaryPosition(p)}\t${p.age}\t${Math.round(p.fitness)}%\t${Math.round(p.morale)}%\tR$ ${Math.round(p.value ?? 0)}`)
    .join('\n')
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `squad_report_${saveStore.currentSave?.id ?? 'save'}.txt`
  a.click()
  URL.revokeObjectURL(url)
}

async function loadSquadData(): Promise<void> {
  try {
    const clubId = playerClubId.value
    if (!clubId) return
    const [clubPlayers, clubMatches] = await Promise.all([
      playersRepo.getByClubId(clubId),
      matchesRepo.getByClubId(clubId),
      trainingStore.loadCurrentPlan(),
    ])
    players.value = clubPlayers

    // Find next match
    const scheduled = clubMatches
      .filter((m) => m.status === 'scheduled')
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())

    const m = scheduled[0]
    if (m) {
      nextMatch.value = m
      const isHome = m.homeClubId === clubId
      nextMatchIsAway.value = !isHome
      const oppId = isHome ? m.awayClubId : m.homeClubId
      nextOpponentClub.value = (await clubsRepo.getById(oppId)) ?? null
    }
  } catch (error) {
    loadError.value = errorText(error)
  } finally {
    loading.value = false
  }
}

onMounted(loadSquadData)
watch(() => saveStore.currentSave?.currentDate, loadSquadData)
</script>
