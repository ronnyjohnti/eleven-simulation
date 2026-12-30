<template>
  <header
    class="bg-surface-container-low px-4 sm:px-6 py-4 border-b border-outline-variant flex items-start sm:items-center justify-between gap-4 shrink-0"
  >
    <div class="flex items-center gap-3 min-w-0">
      <div class="relative shrink-0">
        <PlayerPhoto :player-id="player.id" :name="player.name" :size="48" />
        <span
          class="absolute -bottom-1 -right-1 px-1 rounded bg-primary text-on-primary font-data-mono font-bold text-[10px]"
        >
          {{ Math.round(calculatePlayerOverall(player)) }}
        </span>
      </div>
      <div class="flex flex-col min-w-0">
        <div class="flex items-center gap-2 flex-wrap">
          <h2 class="text-headline-md font-headline-md text-on-surface font-bold tracking-tight">
            {{ player.name }}
          </h2>
          <PositionBadge :position="primaryPosition(player)" size="xs" />
          <CountryFlag :country="player.nationality" size="small" />
          <span class="text-label-xs text-outline font-data-mono">
            {{ player.age }} {{ t('player.yearsOld') }}
          </span>
        </div>
        <div class="text-body-sm text-on-surface-variant flex items-center gap-x-3 gap-y-1 mt-0.5 flex-wrap">
          <span v-if="club" class="flex items-center gap-1.5">
            <ClubCrest :club="club" :size="14" />
            <strong class="text-on-surface">{{ club.name }}</strong>
          </span>
          <span v-else class="text-outline italic">{{ t('player.freeAgent') }}</span>
          <span>
            {{ t('player.marketValue') }}:
            <strong class="text-tertiary-container font-data-mono">{{ value }}</strong>
          </span>
          <span v-if="club">
            {{ t('player.contractTerm') }}:
            <strong class="text-on-surface font-data-mono">
              {{ formatMonthYear(player.contractUntil, locale) }}
            </strong>
          </span>
        </div>
      </div>
    </div>
    <button
      type="button"
      class="p-1.5 rounded hover:bg-surface-container text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer"
      :aria-label="t('common.close')"
      @click="$emit('close')"
    >
      <span class="material-symbols-outlined text-[22px]">close</span>
    </button>
  </header>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { Club, Player } from '@eleven/shared-types'
import ClubCrest from '@/components/app/ClubCrest.vue'
import CountryFlag from '@/components/app/CountryFlag.vue'
import PlayerPhoto from '@/components/app/PlayerPhoto.vue'
import PositionBadge from '@/components/app/PositionBadge.vue'
import { formatMonthYear } from '@/utils/formatters'
import { calculatePlayerOverall, primaryPosition } from '@/utils/playerPositions'

/** Who is being negotiated. */
defineProps<{ player: Player; club: Club | null; value: string }>()
defineEmits<{ close: [] }>()

const { t, locale } = useI18n()
</script>
