<template>
  <div class="h-2 rounded-full overflow-hidden" :class="TRACKS[level]">
    <div class="h-full rounded-full" :class="FILLS[level]" :style="{ width: `${percent}%` }" />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

type Level = 'secure' | 'warning' | 'critical'

const FILLS: Record<Level, string> = {
  secure: 'bg-primary',
  warning: 'bg-tertiary-container',
  critical: 'bg-error',
}
const TRACKS: Record<Level, string> = {
  secure: 'bg-primary/15',
  warning: 'bg-tertiary-container/20',
  critical: 'bg-error/15',
}

const props = withDefaults(defineProps<{ value: number; max: number; level?: Level }>(), {
  level: 'secure',
})

const percent = computed(() =>
  props.max > 0 ? Math.max(0, Math.min(100, (props.value / props.max) * 100)) : 100,
)
</script>
