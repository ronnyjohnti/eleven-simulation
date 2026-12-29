<template>
  <div class="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
    <div class="flex flex-col gap-5 min-w-0">
      <PlayerContractCard
        :player="player"
        :club-name="clubName"
        :is-own-player="isOwnPlayer"
        @changed="$emit('changed')"
      />
      <PlayerListingCard
        v-if="isOwnPlayer && !loan"
        :player="player"
        @updated="$emit('changed')"
      />
    </div>
    <div class="flex flex-col gap-5 min-w-0">
      <PlayerLoanCard
        v-if="loan"
        :player="player"
        :loan="loan"
        :club-name="clubName"
        @propose="proposal = $event"
        @changed="$emit('changed')"
      />
      <PlayerOffers
        v-model:proposal="proposal"
        :player="player"
        :clubs="clubs"
        :club-name="clubName"
        @changed="$emit('changed')"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { Club, Player } from '@eleven/shared-types'
import { isBorrowed } from '@eleven/simulation-engine'
import PlayerContractCard from './PlayerContractCard.vue'
import PlayerListingCard from './PlayerListingCard.vue'
import PlayerLoanCard from './PlayerLoanCard.vue'
import PlayerOffers from './PlayerOffers.vue'

/** The contract of the player and everything that may change it. */
const props = defineProps<{
  player: Player
  clubs: Club[]
  clubName: (id: string) => string
  isOwnPlayer: boolean
}>()
defineEmits<{ changed: [] }>()
const proposal = defineModel<'permanent' | 'loan' | null>('proposal', { required: true })

const loan = computed(() => (isBorrowed(props.player) ? props.player.loan : undefined))
</script>
