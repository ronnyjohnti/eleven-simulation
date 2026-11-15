<template>
  <div class="base-card">
    <slot />
  </div>
</template>

<script setup lang="ts">
defineProps<{
  title?: string
  hover?: boolean
}>()
</script>

<style scoped>
.base-card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  box-shadow: var(--shadow-card);
  padding: var(--card-padding);
  transition:
    transform 150ms ease,
    box-shadow 150ms ease;
}
.base-card:hover {
  box-shadow: var(--shadow-lift);
}
</style>
