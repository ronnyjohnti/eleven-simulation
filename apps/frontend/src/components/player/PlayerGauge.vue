<template>
  <div class="flex flex-col items-center gap-1.5">
    <div class="relative grid place-items-center w-16 h-16" :class="colorClass">
      <svg class="absolute inset-0 -rotate-90" viewBox="0 0 36 36" fill="none" aria-hidden="true">
        <circle cx="18" cy="18" r="16" class="stroke-surface-variant" stroke-width="3" />
        <circle
          cx="18"
          cy="18"
          r="16"
          pathLength="100"
          stroke="currentColor"
          stroke-width="3"
          stroke-linecap="round"
          :stroke-dasharray="`${value} 100`"
        />
      </svg>
      <strong class="font-data-mono text-sm text-on-surface">{{ value }}%</strong>
    </div>
    <span class="text-xs text-on-surface-variant">{{ label }}</span>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

/** A percentage of the player, such as his fitness, in a ring. */
const props = defineProps<{ label: string; value: number }>()

const colorClass = computed(() => {
  if (props.value >= 80) return 'text-primary'
  if (props.value >= 65) return 'text-secondary'
  if (props.value >= 50) return 'text-tertiary-container'
  return 'text-error'
})
</script>
