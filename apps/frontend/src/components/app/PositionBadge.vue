<template>
  <div class="inline-flex items-center gap-1.5 flex-wrap">
    <span
      class="font-data-mono font-bold uppercase rounded-md tracking-wider inline-flex items-center justify-center select-none"
      :class="[badgeColorClass(position), sizeClasses]"
    >
      {{ position }}
    </span>
    <span
      v-if="secondary"
      class="font-data-mono font-bold uppercase rounded-md tracking-wider inline-flex items-center justify-center select-none bg-surface-container text-on-surface-variant/80 border border-outline-variant/20"
      :class="secondarySizeClasses"
    >
      {{ secondary }}
    </span>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{
    position: string
    secondary?: string | null
    size?: 'xs' | 'sm' | 'md'
  }>(),
  {
    secondary: null,
    size: 'sm',
  },
)

const sizeClasses = computed(() => {
  switch (props.size) {
    case 'xs':
      return 'px-1.5 py-0.2 text-[10px]'
    case 'md':
      return 'px-2.5 py-1 text-xs'
    case 'sm':
    default:
      return 'px-2 py-0.5 text-[11px]'
  }
})

const secondarySizeClasses = computed(() => {
  switch (props.size) {
    case 'xs':
      return 'px-1 py-0.2 text-[9px]'
    case 'md':
      return 'px-2 py-0.5 text-[11px]'
    case 'sm':
    default:
      return 'px-1.5 py-0.5 text-[10px]'
  }
})

function badgeColorClass(pos: string): string {
  const p = (pos || '').toUpperCase().trim()
  if (p === 'GK') {
    return 'badge-goalkeeper'
  }
  if (['CB', 'LB', 'RB', 'LWB', 'RWB', 'ZAG', 'LE', 'LD'].includes(p)) {
    return 'badge-defense'
  }
  if (['CDM', 'CM', 'CAM', 'LM', 'RM', 'VOL', 'MC', 'MEI'].includes(p)) {
    return 'badge-midfield'
  }
  if (['ST', 'CF', 'LW', 'RW', 'ATA', 'SA', 'PE', 'PD'].includes(p)) {
    return 'badge-attack'
  }
  return 'badge-default'
}
</script>

<style scoped>
.badge-goalkeeper {
  color: color-mix(in srgb, var(--color-position-goalkeeper, #f97316) var(--position-text-strength), var(--position-text-shade));
  background: color-mix(in srgb, var(--color-position-goalkeeper, #f97316) 18%, transparent);
  border: 1px solid color-mix(in srgb, var(--color-position-goalkeeper, #f97316) 38%, transparent);
}

.badge-defense {
  color: color-mix(in srgb, var(--color-position-defense, #3b82f6) var(--position-text-strength), var(--position-text-shade));
  background: color-mix(in srgb, var(--color-position-defense, #3b82f6) 18%, transparent);
  border: 1px solid color-mix(in srgb, var(--color-position-defense, #3b82f6) 38%, transparent);
}

.badge-midfield {
  color: color-mix(in srgb, var(--color-position-midfield, #22c55e) var(--position-text-strength), var(--position-text-shade));
  background: color-mix(in srgb, var(--color-position-midfield, #22c55e) 18%, transparent);
  border: 1px solid color-mix(in srgb, var(--color-position-midfield, #22c55e) 38%, transparent);
}

.badge-attack {
  color: color-mix(in srgb, var(--color-position-attack, #ef4444) var(--position-text-strength), var(--position-text-shade));
  background: color-mix(in srgb, var(--color-position-attack, #ef4444) 18%, transparent);
  border: 1px solid color-mix(in srgb, var(--color-position-attack, #ef4444) 38%, transparent);
}

.badge-default {
  color: var(--color-text-secondary, #a1a1aa);
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.15);
}
</style>
