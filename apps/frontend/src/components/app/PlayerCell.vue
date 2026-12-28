<template>
  <span class="flex items-center gap-2.5 min-w-0">
    <PlayerPhoto :player-id="player.id" :name="player.name" :size="32" />
    <span class="flex flex-col gap-0.5 min-w-0">
      <RouterLink
        v-if="linked"
        :to="{ name: 'player', params: { id: player.id } }"
        class="font-semibold text-on-surface hover:text-primary truncate"
      >
        {{ player.name }}
      </RouterLink>
      <span v-else class="font-semibold text-on-surface truncate">{{ player.name }}</span>
      <span class="flex items-center gap-1.5 text-[11px] text-on-surface-variant">
        <PositionBadge v-if="showPosition" :position="primaryPosition(player)" size="xs" />
        <CountryFlag :country="player.nationality" />
        <slot />
      </span>
    </span>
  </span>
</template>

<script setup lang="ts">
import { RouterLink } from 'vue-router'
import type { Player } from '@eleven/shared-types'
import CountryFlag from './CountryFlag.vue'
import PlayerPhoto from './PlayerPhoto.vue'
import PositionBadge from './PositionBadge.vue'
import { primaryPosition } from '@/utils/playerPositions'

/** Academy players have no page of their own, so their names are not links. */
withDefaults(defineProps<{ player: Player; linked?: boolean; showPosition?: boolean }>(), {
  linked: true,
  showPosition: true,
})
</script>
