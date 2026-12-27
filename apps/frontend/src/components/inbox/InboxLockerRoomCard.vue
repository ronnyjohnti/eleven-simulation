<template>
  <div class="flex flex-col gap-4 my-2 relative z-10">
    <div class="bg-surface-container rounded-xl p-5 border border-outline-variant/15 flex flex-col gap-4">
      <div class="flex items-center justify-between border-b border-outline-variant/15 pb-3">
        <div class="flex items-center gap-2">
          <span class="material-symbols-outlined text-secondary text-[20px]">forum</span>
          <span class="font-headline-sm text-sm text-on-surface font-bold">
            {{ t('inbox.lockerRoom.title') }}
          </span>
        </div>
        <span class="px-2 py-0.5 rounded-full bg-secondary-container/20 text-secondary font-label-xs text-[10px] uppercase font-bold tracking-wider">
          {{ t('inbox.categories.locker_room') }}
        </span>
      </div>

      <!-- Athlete Snapshot with Clickable Link -->
      <div class="flex items-center gap-4 bg-surface-container-lowest p-3.5 rounded-xl border border-outline-variant/10">
        <RouterLink
          v-if="player"
          :to="{ name: 'player', params: { id: player.id } }"
          class="relative w-14 h-14 rounded-xl bg-surface-container-highest overflow-hidden flex items-center justify-center shrink-0 hover:ring-2 hover:ring-primary transition-all"
        >
          <PlayerPhoto :player-id="player.id" :name="player.name" :size="56" />
        </RouterLink>
        <div class="flex flex-col min-w-0">
          <RouterLink
            v-if="player"
            :to="{ name: 'player', params: { id: player.id } }"
            class="font-headline-sm text-base text-on-surface font-bold truncate hover:text-primary hover:underline transition-colors"
          >
            {{ player.name }}
          </RouterLink>
          <span v-else class="font-headline-sm text-base text-on-surface font-bold">
            {{ playerNameFallback }}
          </span>
          <span v-if="player" class="font-label-xs text-xs text-on-surface-variant">
            {{ primaryPosition(player) }} • {{ t('squad.kpi.ageYears', { age: player.age }) }}
          </span>
          <div v-if="player" class="flex items-center gap-1.5 mt-1">
            <span class="font-label-xs text-[11px] text-outline">
              {{ t('inbox.lockerRoom.playerMood') }}:
            </span>
            <span class="font-data-mono text-[11px] text-primary font-bold">
              {{ Math.round(player.morale ?? 70) }}%
            </span>
          </div>
        </div>
      </div>

      <!-- Dialogue Body Text -->
      <div class="p-3.5 bg-surface-container-low rounded-lg text-xs text-on-surface leading-relaxed border border-outline-variant/10">
        <p v-if="message.body">{{ message.body }}</p>
      </div>

      <!-- Interactive Dialogue Options -->
      <div
        v-if="message.options && message.options.length > 0"
        class="space-y-3 pt-2 border-t border-outline-variant/15"
      >
        <h4 class="font-label-xs text-xs uppercase tracking-wider text-secondary font-bold">
          {{ message.selectedOptionId ? t('dashboard.inboxDialog.responseRecorded') : t('dashboard.inboxDialog.chooseResponse') }}
        </h4>

        <div v-if="!message.selectedOptionId" class="space-y-2">
          <button
            v-for="opt in message.options"
            :key="opt.id"
            type="button"
            class="w-full text-left p-3.5 rounded-xl bg-surface-container hover:bg-surface-container-high border border-outline-variant/20 hover:border-primary/40 text-xs text-on-surface transition-all cursor-pointer flex items-center justify-between"
            @click="$emit('select-option', opt)"
          >
            <span>{{ opt.label }}</span>
            <span class="material-symbols-outlined text-[16px] text-outline">chevron_right</span>
          </button>
        </div>
        <div
          v-else
          class="p-4 rounded-xl bg-primary/10 border border-primary/25 space-y-1.5"
        >
          <p class="font-headline-sm text-xs text-primary font-bold">
            {{ selectedOption?.label }}
          </p>
          <p class="font-body-sm text-xs text-on-surface-variant">
            {{ selectedOption?.responseMessage }}
          </p>
        </div>
      </div>
    </div>

    <!-- Direct Action Button: "Ver Elenco" -->
    <div class="flex items-center justify-end gap-3 pt-3 border-t border-outline-variant/15">
      <button
        type="button"
        class="px-4 py-2 rounded-xl bg-surface-container-high hover:bg-surface-container-highest text-on-surface font-headline-sm text-xs transition-all flex items-center gap-1.5 cursor-pointer font-bold shadow-sm"
        @click="goToSquad"
      >
        <span class="material-symbols-outlined text-[18px]">group</span>
        {{ t('inbox.actions.viewSquad') }}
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
import type { InboxMessage, InboxOption, Player } from '@eleven/shared-types'

const props = defineProps<{
  message: InboxMessage
  squad: Player[]
}>()

defineEmits<{
  (e: 'select-option', opt: InboxOption): void
}>()

const { t } = useI18n()
const router = useRouter()

const playerNameFallback = computed(() => {
  // Title pattern: "Conversa com Phil Foden"
  const m = props.message.title.replace(/^Conversa com\s*/i, '').trim()
  return m || 'Jogador'
})

const player = computed<Player | null>(() => {
  const optWithPlayer = props.message.options?.find((o) => o.playerId)
  if (optWithPlayer?.playerId) {
    return props.squad.find((p) => p.id === optWithPlayer.playerId) ?? null
  }
  const name = playerNameFallback.value.toLowerCase()
  return props.squad.find((p) => p.name.toLowerCase().includes(name)) ?? null
})

const selectedOption = computed(() => {
  return props.message.options?.find((o) => o.id === props.message.selectedOptionId)
})

function goToSquad(): void {
  router.push({ name: 'squad' })
}
</script>
