<template>
  <component
    :is="to ? RouterLink : 'button'"
    v-bind="to ? { to } : { type: 'button', disabled }"
    class="flex items-center gap-4 w-full p-4 rounded-xl border text-left transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-wait bg-surface-container-low border-outline-variant/15 hover:border-primary/60"
  >
    <span class="material-symbols-outlined text-[24px] text-primary">{{ icon }}</span>
    <span class="min-w-0">
      <span class="block text-sm font-semibold text-on-surface">{{ title }}</span>
      <span class="block text-xs text-on-surface-variant">{{ description }}</span>
    </span>
  </component>
</template>

<script setup lang="ts">
import { RouterLink, type RouteLocationRaw } from 'vue-router'

defineProps<{
  icon: string
  title: string
  description: string
  to?: RouteLocationRaw
  disabled?: boolean
}>()
</script>
