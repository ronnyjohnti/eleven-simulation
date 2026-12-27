<template>
  <section class="flex flex-col gap-3">
    <h2 class="font-headline-sm text-base text-on-surface">
      {{ t('clubView.squad', { count: players.length }, players.length) }}
    </h2>
    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
      <RouterLink
        v-for="player in players"
        :key="player.id"
        :to="{ name: 'player', params: { id: player.id } }"
        class="flex items-center gap-3 p-3 bg-surface-container-low rounded-xl border border-outline-variant/15 hover:border-primary transition-colors"
      >
        <PlayerPhoto :player-id="player.id" :name="player.name" :size="44" />
        <span class="flex flex-col gap-1 min-w-0 flex-1">
          <span class="text-sm font-semibold text-on-surface truncate">
            {{ player.displayName || player.name }}
          </span>
          <span class="flex items-center gap-2 text-[11px] text-on-surface-variant">
            <PositionBadge :position="primaryPosition(player) ?? '—'" size="xs" />
            {{ t('clubView.age', { age: player.age }) }} • {{ formatCurrencyBRL(player.value) }}
          </span>
        </span>
        <strong class="font-data-mono text-lg text-on-surface">
          {{ Math.round(calculatePlayerOverall(player)) }}
        </strong>
      </RouterLink>
    </div>
  </section>
</template>

<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { Player } from '@eleven/shared-types'
import PlayerPhoto from '@/components/app/PlayerPhoto.vue'
import PositionBadge from '@/components/app/PositionBadge.vue'
import { formatCurrencyBRL } from '@/utils/formatters'
import { calculatePlayerOverall, primaryPosition } from '@/utils/playerPositions'

defineProps<{ players: Player[] }>()

const { t } = useI18n()
</script>
