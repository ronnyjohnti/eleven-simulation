<template>
  <div class="flex flex-col gap-4 my-2 relative z-10">
    <div class="bg-surface-container rounded-xl p-5 border border-outline-variant/15 flex flex-col gap-4">
      <div class="flex items-center justify-between border-b border-outline-variant/15 pb-3">
        <div class="flex items-center gap-2">
          <span class="material-symbols-outlined text-error text-[20px]">healing</span>
          <span class="font-headline-sm text-sm text-on-surface font-bold">
            {{ t('inbox.medicalReport.title') }}
          </span>
        </div>
        <span class="px-2 py-0.5 rounded-full bg-error-container text-error font-label-xs text-[10px] uppercase font-bold tracking-wider">
          {{ t('inbox.categories.medical') }}
        </span>
      </div>

      <!-- Athlete Snapshot with Clickable Link -->
      <div class="flex items-center gap-4 bg-surface-container-lowest p-3.5 rounded-xl border border-outline-variant/10">
        <RouterLink
          v-if="player"
          :to="{ name: 'player', params: { id: player.id } }"
          class="relative w-14 h-14 rounded-xl bg-surface-container-highest overflow-hidden flex items-center justify-center shrink-0 hover:ring-2 hover:ring-error transition-all"
        >
          <PlayerPhoto :player-id="player.id" :name="player.name" :size="56" />
          <div class="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-error" />
        </RouterLink>
        <div class="flex flex-col min-w-0">
          <RouterLink
            v-if="player"
            :to="{ name: 'player', params: { id: player.id } }"
            class="font-headline-sm text-base text-on-surface font-bold truncate hover:text-error hover:underline transition-colors"
          >
            {{ player.name }}
          </RouterLink>
          <span v-else class="font-headline-sm text-base text-on-surface font-bold">
            {{ playerNameFallback }}
          </span>
          <span v-if="player" class="font-label-xs text-xs text-on-surface-variant">
            {{ primaryPosition(player) }} • {{ t('squad.kpi.ageYears', { age: player.age }) }}
          </span>
          <div class="flex items-center gap-1.5 mt-1">
            <span class="w-1.5 h-1.5 rounded-full bg-error" />
            <span class="font-data-mono text-[11px] text-error font-semibold">
              {{ t('inbox.playerCard.condition', { pct: player ? Math.round(player.fitness) : 68 }) }}
            </span>
          </div>
        </div>
      </div>

      <!-- Medical Details & Treatment Diagnosis -->
      <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div class="p-3 bg-surface-container-low rounded-lg border border-outline-variant/10 flex flex-col gap-1">
          <span class="font-label-xs text-[10px] text-outline uppercase font-semibold">
            {{ t('inbox.medicalReport.diagnosis') }}
          </span>
          <span class="font-headline-sm text-xs text-on-surface font-bold">
            {{ diagnosisText }}
          </span>
        </div>

        <div class="p-3 bg-surface-container-low rounded-lg border border-outline-variant/10 flex flex-col gap-1">
          <span class="font-label-xs text-[10px] text-outline uppercase font-semibold">
            {{ t('inbox.medicalReport.forecast') }}
          </span>
          <span class="font-headline-sm text-xs text-error font-bold">
            {{ t('inbox.medicalReport.matches', { count: matchesRemaining }) }}
          </span>
        </div>
      </div>

      <!-- Physio Protocol -->
      <div class="p-3.5 bg-surface-container-high rounded-lg flex items-start gap-3 border border-outline-variant/10">
        <div class="w-7 h-7 rounded-full bg-error/20 flex items-center justify-center shrink-0 mt-0.5">
          <span class="material-symbols-outlined text-error text-[18px]">medical_services</span>
        </div>
        <div class="flex flex-col">
          <span class="font-label-md text-xs text-on-surface font-bold">
            {{ t('inbox.medicalReport.treatment') }}
          </span>
          <p class="font-body-sm text-xs text-on-surface-variant mt-0.5 italic">
            "{{ t('inbox.medicalReport.physioAdvice') }}"
          </p>
        </div>
      </div>
    </div>

    <!-- Direct Action Button: "Ver Departamento Médico" -->
    <div class="flex items-center justify-end gap-3 pt-3 border-t border-outline-variant/15">
      <button
        type="button"
        class="px-4 py-2 rounded-xl bg-error-container text-on-error font-headline-sm text-xs transition-all flex items-center gap-1.5 cursor-pointer font-bold shadow-sm"
        @click="goToSquad"
      >
        <span class="material-symbols-outlined text-[18px]">healing</span>
        {{ t('inbox.actions.viewMedical') }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRouter, RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { primaryPosition } from '@/utils/playerPositions'
import PlayerPhoto from '@/components/app/PlayerPhoto.vue'
import type { InboxMessage, Player } from '@eleven/shared-types'

const props = defineProps<{
  message: InboxMessage
  squad: Player[]
}>()

const { t } = useI18n()
const router = useRouter()

const playerNameFallback = computed(() => {
  // Title pattern: "DM: John Stones lesionado"
  const m = props.message.title.replace(/^DM:\s*/i, '').replace(/\s+lesionado.*$/i, '').trim()
  return m || 'Jogador'
})

const player = computed<Player | null>(() => {
  const name = playerNameFallback.value.toLowerCase()
  return props.squad.find((p) => p.name.toLowerCase().includes(name)) ?? null
})

const matchesRemaining = computed(() => {
  if (player.value?.injuryMatchesRemaining) {
    return player.value.injuryMatchesRemaining
  }
  const match = props.message.subtitle.match(/\d+/)
  return match ? parseInt(match[0], 10) : 2
})

const diagnosisText = computed(() => {
  if (props.message.body) return props.message.body
  return 'Fadiga muscular de adutor grau 1'
})

function goToSquad(): void {
  router.push({ name: 'squad' })
}
</script>
