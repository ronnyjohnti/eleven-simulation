<template>
  <section
    class="flex flex-col min-h-0 rounded-2xl bg-surface-container-low border border-outline-variant/15 p-3"
  >
    <h3 class="pb-2 text-sm font-bold text-on-surface">{{ t('match.tacticsWindow.bench') }}</h3>
    <ul class="flex-1 min-h-0 overflow-y-auto space-y-1" data-testid="match-bench">
      <li v-for="player in players" :key="player.id">
        <button
          type="button"
          class="w-full grid grid-cols-[2.25rem_minmax(0,1fr)_1.75rem_5.25rem] items-center gap-2 p-1.5 rounded-lg text-left text-xs cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          :class="
            selectedId === player.id
              ? 'bg-primary/20 ring-1 ring-primary'
              : 'bg-surface-container hover:bg-surface-container-high'
          "
          :draggable="!disabled && !player.isInjured"
          :disabled="disabled || player.isInjured"
          @dragstart="$event.dataTransfer?.setData('text/plain', player.id)"
          @click="$emit('select', player.id)"
        >
          <PositionBadge :position="player.position" size="xs" />
          <span class="min-w-0">
            <span class="block truncate font-semibold text-on-surface">{{ player.name }}</span>
            <span v-if="player.isInjured" class="block text-[10px] text-error">
              {{ t('match.postMatch.actionInjury') }}
            </span>
            <span v-else-if="player.otherPositions.length" class="block truncate text-[10px] text-outline">
              {{ player.otherPositions.join(' · ') }}
            </span>
          </span>
          <span class="font-data text-sm font-bold text-primary text-center">{{ player.overall }}</span>
          <ConditionMeter :condition="player.condition" />
        </button>
      </li>
      <li v-if="players.length === 0" class="text-xs text-on-surface-variant">
        {{ t('match.noSubsAvailable') }}
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { PositionCode } from '@eleven/shared-types'
import ConditionMeter from '@/components/app/ConditionMeter.vue'
import PositionBadge from '@/components/app/PositionBadge.vue'

defineProps<{
  players: {
    id: string
    name: string
    position: PositionCode
    otherPositions: PositionCode[]
    overall: number
    condition: number
    isInjured: boolean
  }[]
  selectedId: string
  /** Nobody else can come on. */
  disabled: boolean
}>()

defineEmits<{ select: [playerId: string] }>()

const { t } = useI18n()
</script>
