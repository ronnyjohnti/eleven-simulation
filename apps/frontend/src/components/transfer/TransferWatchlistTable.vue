<template>
  <TransferPlayersTable
    name="transfers.watchlist"
    :title="t('transfers.watchlistTitle')"
    icon="bookmark"
    empty-icon="bookmark_border"
    :empty-message="t('transfers.watchlist.empty')"
    :players="players"
    :get-club-name="getClubName"
    @negotiate="emit('negotiate', $event)"
    @view-player="emit('viewPlayer', $event)"
    @view-club="emit('viewClub', $event)"
  >
    <template #actions="{ player }">
      <button
        type="button"
        class="px-2.5 py-1 text-on-surface-variant hover:text-error text-label-xs font-label-xs rounded border border-outline-variant hover:border-error transition-colors"
        @click="emit('remove', player.id)"
      >
        {{ t('transfers.watchlist.remove') }}
      </button>
    </template>
  </TransferPlayersTable>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { Player } from '@eleven/shared-types'
import TransferPlayersTable from './TransferPlayersTable.vue'

defineProps<{
  players: Player[]
  getClubName: (id: string) => string
}>()

const emit = defineEmits<{
  (e: 'negotiate', player: Player): void
  (e: 'remove', playerId: string): void
  (e: 'viewPlayer', playerId: string): void
  (e: 'viewClub', clubId: string): void
}>()

const { t } = useI18n()
</script>
