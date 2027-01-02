<template>
  <div
    class="min-h-12 flex items-center gap-x-3 gap-y-1 flex-wrap rounded-xl bg-surface-container-low border border-outline-variant/15 px-3 py-1.5 text-xs"
  >
    <template v-if="player">
      <PositionBadge :position="player.position" size="xs" />
      <span class="font-bold text-sm text-on-surface truncate max-w-40">{{ player.name }}</span>
      <span class="font-data font-bold text-primary" :title="t('tacticsView.rosterColumns.overall')">
        {{ player.overall }}
      </span>
      <ConditionMeter class="w-24" :condition="player.condition" />
      <RatingBadge v-if="player.rating !== null" :rating="player.rating" />
      <span v-if="player.positions.length > 1" class="flex items-center gap-1">
        <button
          v-for="{ code, isKnown } in player.positions"
          :key="code"
          type="button"
          class="px-2 py-1 rounded-lg font-data text-[11px] font-bold cursor-pointer"
          :class="
            code === player.position
              ? 'bg-primary text-on-primary'
              : isKnown
                ? 'bg-surface-container-high text-on-surface'
                : 'bg-surface-container text-outline'
          "
          :aria-pressed="code === player.position"
          :title="t(isKnown ? 'tacticsView.playAs' : 'match.tacticsWindow.unknownPosition', { pos: code })"
          @click="player.slot !== undefined && $emit('position', player.slot, code)"
        >
          {{ code }}
        </button>
      </span>
      <button
        v-if="player.slot !== undefined"
        type="button"
        class="lg:hidden ml-auto px-3 py-1.5 rounded-lg bg-primary text-on-primary font-bold cursor-pointer"
        @click="$emit('replace')"
      >
        {{ t('match.tacticsWindow.replace') }}
      </button>
      <span v-else class="text-on-surface-variant">{{ t('match.tacticsWindow.chooseOutgoing') }}</span>
    </template>
    <span v-else class="text-on-surface-variant">{{ t('match.tacticsWindow.choosePlayer') }}</span>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { PositionCode } from '@eleven/shared-types'
import ConditionMeter from '@/components/app/ConditionMeter.vue'
import PositionBadge from '@/components/app/PositionBadge.vue'
import RatingBadge from '@/components/app/RatingBadge.vue'

defineProps<{
  player: {
    name: string
    position: PositionCode
    overall: number
    condition: number
    rating: number | null
    /** Only who is on the pitch has one. */
    slot: number | undefined
    positions: { code: PositionCode; isKnown: boolean }[]
  } | null
}>()

defineEmits<{ position: [slot: number, position: PositionCode]; replace: [] }>()

const { t } = useI18n()
</script>
