<template>
  <span class="px-1.5 py-0.5 rounded font-data-mono font-bold text-[11px]" :class="colorClass">
    {{ rating === null ? '—' : rating.toFixed(1) }}
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue'

/** Average or match rating of a player, from 0 to 10. */
const props = defineProps<{ rating: number | null }>()

const colorClass = computed(() => {
  const rating = props.rating ?? 0
  if (rating >= 7.8) return 'bg-primary text-on-primary'
  if (rating >= 7) return 'bg-surface-container text-primary border border-primary/30'
  if (rating >= 6.5) return 'bg-surface-container text-secondary border border-secondary/30'
  return 'bg-surface-container text-outline'
})
</script>
