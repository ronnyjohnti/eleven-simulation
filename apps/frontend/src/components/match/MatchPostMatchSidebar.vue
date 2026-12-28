<template>
  <div class="lg:col-span-4 flex flex-col gap-4">
    <!-- CARD DO MVP (HOMEM DO JOGO) -->
    <div
      v-if="mvp"
      class="rounded-2xl bg-surface-container-low border border-outline-variant/15 p-5 shadow-xl flex flex-col gap-3"
    >
      <div class="flex items-center justify-between pb-2 border-b border-outline-variant/10">
        <span
          class="font-headline text-xs font-bold text-tertiary-container uppercase tracking-wider"
        >
          {{ t('match.mvp') }}
        </span>
        <span class="px-2 py-0.5 rounded bg-primary text-on-primary font-data text-xs font-bold">
          {{ t('match.mvpRating', { rating: mvp.rating.toFixed(1) }) }}
        </span>
      </div>

      <div class="flex items-center gap-3">
        <div
          class="w-12 h-12 rounded-xl bg-surface-container-high border border-outline-variant/20 flex items-center justify-center text-primary shrink-0 cursor-pointer hover:opacity-80 transition-opacity"
          @click="emit('go-to-player', mvp.performance.playerId)"
        >
          <PlayerPhoto :player-id="mvp.performance.playerId" :size="50" />
        </div>
        <div class="flex flex-col min-w-0">
          <RouterLink
            :to="{ name: 'player', params: { id: mvp.performance.playerId } }"
            class="font-headline text-sm font-bold text-on-surface truncate hover:text-primary transition-colors cursor-pointer"
          >
            {{ playerName(mvp.performance.playerId) }}
          </RouterLink>
          <span class="font-body text-xs text-on-surface-variant truncate">
            {{ teamNameForPlayer(mvp.performance.playerId) }} •
            {{ t('match.matchMinutes', { minutes: mvp.performance.minutesPlayed }) }}
          </span>
        </div>
      </div>

      <div class="grid grid-cols-2 gap-2 mt-1">
        <div class="p-2 rounded-xl bg-surface-container flex flex-col">
          <span class="font-data text-[10px] text-outline font-semibold uppercase">
            {{ t('match.matchGoals') }}
          </span>
          <span class="font-data text-base text-primary font-bold">
            {{ mvp.performance.goals }}
          </span>
        </div>
        <div class="p-2 rounded-xl bg-surface-container flex flex-col">
          <span class="font-data text-[10px] text-outline font-semibold uppercase">
            {{ t('match.matchCards') }}
          </span>
          <span class="font-data text-base text-secondary font-bold">
            {{ mvp.performance.yellowCards }}🟨
          </span>
        </div>
      </div>
    </div>

    <ClubThermometer />
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { PlayerMatchPerformance } from '@eleven/shared-types'
import PlayerPhoto from '@/components/app/PlayerPhoto.vue'
import ClubThermometer from './ClubThermometer.vue'

defineProps<{
  mvp: { performance: PlayerMatchPerformance; rating: number } | undefined
  playerName: (playerId: string) => string
  teamNameForPlayer: (playerId: string) => string
}>()

const emit = defineEmits<{
  'go-to-player': [playerId: string]
}>()

const { t } = useI18n()
</script>
