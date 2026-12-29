<template>
  <TransferPlayersTable
    name="transfers.market"
    :title="t('transfers.tabs.market')"
    empty-icon="search_off"
    :players="players"
    :get-club-name="getClubName"
    @negotiate="emit('negotiate', $event)"
    @view-player="emit('viewPlayer', $event)"
    @view-club="emit('viewClub', $event)"
  >
    <template #actions="{ player }">
      <!-- Watchlist Bookmark -->
      <button
        type="button"
        class="p-1 rounded text-on-surface-variant hover:text-primary transition-colors"
        :title="isWatchlisted(player.id) ? t('transfers.watchlist.remove') : t('transfers.watchlist.add')"
        @click="emit('toggleWatchlist', player.id)"
      >
        <span
          class="material-symbols-outlined text-[18px]"
          :class="{ 'text-primary': isWatchlisted(player.id) }"
        >
          {{ isWatchlisted(player.id) ? 'bookmark' : 'bookmark_border' }}
        </span>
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
  isWatchlisted: (id: string) => boolean
  getClubName: (id: string) => string
}>()

const emit = defineEmits<{
  (e: 'negotiate', player: Player): void
  (e: 'toggleWatchlist', playerId: string): void
  (e: 'viewPlayer', playerId: string): void
  (e: 'viewClub', clubId: string): void
}>()

const { t } = useI18n()
</script>
