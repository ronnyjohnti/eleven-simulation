<template>
  <aside
    v-if="player"
    class="fixed z-50 w-72 bg-surface-container-lowest/95 backdrop-blur-md rounded-2xl p-4 space-y-3 shadow-2xl border border-outline-variant/30"
    :class="pinned ? 'pointer-events-auto' : 'pointer-events-none'"
    :style="{ left: `${clampedPosition.x}px`, top: `${clampedPosition.y}px` }"
    @click.stop
  >
    <div class="flex items-start justify-between gap-2">
      <div class="flex flex-col min-w-0">
        <RouterLink
          :to="{ name: 'player', params: { id: player.id } }"
          class="font-headline-sm text-sm text-on-surface hover:text-primary transition-colors truncate"
        >
          {{ player.displayName || player.name }}
        </RouterLink>
        <span class="font-label-xs text-[11px] text-on-surface-variant">
          {{ t('tacticsView.originalPos') }} <strong class="text-on-surface">{{ originalPosition }}</strong>
          <template v-if="assignedPosition">
            • {{ t('tacticsView.onPitchPos') }} <strong class="text-primary">{{ assignedPosition }} ({{ Math.round(affinity) }}%)</strong>
          </template>
        </span>
      </div>

      <div class="flex items-center gap-1.5 shrink-0">
        <span class="px-2 py-0.5 rounded-lg bg-primary/15 text-primary font-data-mono text-xs font-bold">
          {{ Math.round(overall) }}
        </span>
        <button
          v-if="pinned"
          type="button"
          class="w-6 h-6 rounded-md bg-surface-container-high hover:bg-surface-bright text-on-surface-variant hover:text-on-surface flex items-center justify-center cursor-pointer"
          :aria-label="t('common.close')"
          @click="$emit('close')"
        >
          <span class="material-symbols-outlined text-[15px]">close</span>
        </button>
      </div>
    </div>

    <!-- Condition & Morale -->
    <div class="grid grid-cols-2 gap-2">
      <div class="p-2 rounded-lg bg-surface-container-low">
        <div class="flex justify-between text-[10px] mb-1">
          <span class="text-outline">{{ t('tacticsView.condition') }}</span>
          <span class="font-data-mono text-primary font-bold">{{ Math.round(player.fitness ?? 100) }}%</span>
        </div>
        <div class="h-1.5 rounded-full bg-surface-variant overflow-hidden">
          <div class="h-full bg-primary rounded-full" :style="{ width: `${Math.round(player.fitness ?? 100)}%` }" />
        </div>
      </div>
      <div class="p-2 rounded-lg bg-surface-container-low">
        <div class="flex justify-between text-[10px] mb-1">
          <span class="text-outline">{{ t('tacticsView.morale') }}</span>
          <span class="font-data-mono text-secondary font-bold">{{ Math.round(player.morale ?? 75) }}%</span>
        </div>
        <div class="h-1.5 rounded-full bg-surface-variant overflow-hidden">
          <div class="h-full bg-secondary rounded-full" :style="{ width: `${Math.round(player.morale ?? 75)}%` }" />
        </div>
      </div>
    </div>

    <!-- Key Attributes Grid -->
    <div class="grid grid-cols-2 gap-1.5">
      <div
        v-for="attr in attributes"
        :key="attr.key"
        class="flex items-center justify-between px-2.5 py-1 rounded-lg bg-surface-container-low text-[11px]"
      >
        <span class="text-on-surface-variant">{{ attr.label }}</span>
        <span class="font-data-mono font-bold text-on-surface">{{ Math.round(attr.value) }}</span>
      </div>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { Player, PositionCode } from '@eleven/shared-types'

interface Props {
  player: Player | null
  overall: number
  originalPosition: string
  assignedPosition?: PositionCode | undefined
  affinity: number
  attributes: Array<{ key: string; label: string; value: number }>
  x: number
  y: number
  pinned?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  pinned: false,
})

defineEmits<{
  (e: 'close'): void
}>()

const { t } = useI18n()

const clampedPosition = computed(() => {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800
  return {
    x: Math.max(12, Math.min(props.x + 14, vw - 304)),
    y: Math.max(12, Math.min(props.y + 14, vh - 290)),
  }
})
</script>
