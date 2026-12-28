<template>
  <section class="flex flex-col gap-3">
    <h3 class="text-sm font-semibold text-on-surface">
      {{ title }}
      <span v-if="hint" class="block text-xs font-normal text-on-surface-variant">{{ hint }}</span>
    </h3>
    <slot />
  </section>
</template>

<script setup lang="ts">
defineProps<{ title: string; hint?: string | undefined }>()
</script>
