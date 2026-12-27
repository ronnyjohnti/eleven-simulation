<template>
  <div class="rounded-2xl bg-surface-container-low border border-outline-variant/15 p-5 shadow-xl flex flex-col gap-4">
    <!-- Header -->
    <div class="flex items-center justify-between pb-2.5 border-b border-outline-variant/10">
      <div class="flex items-center gap-2">
        <span class="material-symbols-outlined text-error text-[20px]">medical_services</span>
        <h3 class="font-headline text-sm font-bold text-on-surface">
          {{ t('match.postMatch.disciplinarySummary') }}
        </h3>
      </div>
      <span
        v-if="hasOccurrences"
        class="px-2 py-0.5 rounded text-[10px] font-bold font-data bg-error-container/20 text-error border border-error/30 uppercase"
      >
        {{ totalOccurrences }}
      </span>
    </div>

    <!-- Clean match state if neither suspensions nor injuries -->
    <div
      v-if="!hasOccurrences"
      class="py-4 px-3 rounded-xl bg-surface-container/40 border border-outline-variant/10 flex items-center gap-3 text-on-surface-variant text-xs"
    >
      <span class="material-symbols-outlined text-primary text-[22px]">check_circle</span>
      <p class="font-body">{{ t('match.postMatch.cleanDisciplinary') }}</p>
    </div>

    <!-- Occurrences Grid / Columns -->
    <div v-else class="grid grid-cols-1 md:grid-cols-2 gap-4">
      <!-- 1. Suspensões -->
      <div class="flex flex-col gap-2.5 bg-surface-container/50 p-3 rounded-xl border border-outline-variant/10">
        <div class="flex items-center gap-1.5 pb-1 border-b border-outline-variant/10">
          <span class="material-symbols-outlined text-error text-[16px]">warning</span>
          <span class="font-headline text-xs font-bold text-on-surface uppercase tracking-wider">
            {{ t('match.postMatch.suspensions') }}
          </span>
          <span class="ml-auto text-[10px] font-data-mono text-outline">
            ({{ suspendedPlayers.length }})
          </span>
        </div>

        <div v-if="suspendedPlayers.length > 0" class="flex flex-col gap-2">
          <div
            v-for="s in suspendedPlayers"
            :key="s.playerId"
            class="flex items-center justify-between p-2 rounded-lg bg-surface-container-high/60 border border-error/20 gap-2.5"
          >
            <div class="flex items-center gap-2 min-w-0">
              <PlayerPhoto
                :player-id="s.playerId"
                :name="s.player?.name || s.playerId"
                :size="32"
                class="shrink-0 cursor-pointer hover:opacity-80 transition-opacity"
                @click="goToPlayer(s.playerId)"
              />
              <div class="flex flex-col min-w-0">
                <RouterLink
                  :to="{ name: 'player', params: { id: s.playerId } }"
                  class="font-headline text-xs font-bold text-on-surface hover:text-primary transition-colors truncate"
                >
                  {{ s.player?.displayName || s.player?.name || s.playerId }}
                </RouterLink>
                <div class="flex items-center gap-1 text-[11px] text-error font-medium">
                  <span>{{ s.isRedCard ? '🟥' : '🟨' }}</span>
                  <span>{{ s.reason }}</span>
                </div>
              </div>
            </div>

            <div
              v-if="s.clubId"
              class="flex items-center gap-1 shrink-0"
              :title="getClubName(s.clubId)"
            >
              <ClubCrest :club-id="s.clubId" :size="18" />
            </div>
          </div>
        </div>
        <p v-else class="text-[11px] text-outline italic py-2">
          {{ t('match.postMatch.noSuspensions') }}
        </p>
      </div>

      <!-- 2. Lesões -->
      <div class="flex flex-col gap-2.5 bg-surface-container/50 p-3 rounded-xl border border-outline-variant/10">
        <div class="flex items-center gap-1.5 pb-1 border-b border-outline-variant/10">
          <span class="material-symbols-outlined text-tertiary-container text-[16px]">medical_services</span>
          <span class="font-headline text-xs font-bold text-on-surface uppercase tracking-wider">
            {{ t('match.postMatch.injuries') }}
          </span>
          <span class="ml-auto text-[10px] font-data-mono text-outline">
            ({{ injuredPlayers.length }})
          </span>
        </div>

        <div v-if="injuredPlayers.length > 0" class="flex flex-col gap-2">
          <div
            v-for="inj in injuredPlayers"
            :key="inj.playerId"
            class="flex items-center justify-between p-2 rounded-lg bg-surface-container-high/60 border border-tertiary-container/20 gap-2.5"
          >
            <div class="flex items-center gap-2 min-w-0">
              <PlayerPhoto
                :player-id="inj.playerId"
                :name="inj.player?.name || inj.playerId"
                :size="32"
                class="shrink-0 cursor-pointer hover:opacity-80 transition-opacity"
                @click="goToPlayer(inj.playerId)"
              />
              <div class="flex flex-col min-w-0">
                <RouterLink
                  :to="{ name: 'player', params: { id: inj.playerId } }"
                  class="font-headline text-xs font-bold text-on-surface hover:text-primary transition-colors truncate"
                >
                  {{ inj.player?.displayName || inj.player?.name || inj.playerId }}
                </RouterLink>
                <div class="flex items-center gap-1 text-[11px] text-tertiary-container font-medium">
                  <span>🚑</span>
                  <span>{{ t('match.postMatch.injuryNotice') }}</span>
                  <span v-if="inj.minute" class="text-outline">({{ inj.minute }}')</span>
                </div>
              </div>
            </div>

            <div
              v-if="inj.clubId"
              class="flex items-center gap-1 shrink-0"
              :title="getClubName(inj.clubId)"
            >
              <ClubCrest :club-id="inj.clubId" :size="18" />
            </div>
          </div>
        </div>
        <p v-else class="text-[11px] text-outline italic py-2">
          {{ t('match.postMatch.noInjuries') }}
        </p>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { Player } from '@eleven/shared-types'
import PlayerPhoto from '@/components/app/PlayerPhoto.vue'
import ClubCrest from '@/components/app/ClubCrest.vue'

const props = defineProps<{
  suspendedPlayers: Array<{
    playerId: string
    player?: Player | undefined
    clubId: string
    isRedCard: boolean
    reason: string
  }>
  injuredPlayers: Array<{
    playerId: string
    player?: Player | undefined
    clubId: string
    minute?: number | undefined
  }>
  getClubName: (id: string) => string
}>()

const { t } = useI18n()
const router = useRouter()

const totalOccurrences = computed(
  () => props.suspendedPlayers.length + props.injuredPlayers.length,
)

const hasOccurrences = computed(() => totalOccurrences.value > 0)

function goToPlayer(playerId: string): void {
  router.push({ name: 'player', params: { id: playerId } })
}
</script>
