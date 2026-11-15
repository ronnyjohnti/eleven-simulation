<template>
  <span class="base-badge"><slot /></span>
</template>

<script setup lang="ts">
defineProps<{
  variant?: 'default' | 'outline'
}>()
</script>

<style scoped>
.base-badge {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 600;
  line-height: 1.2;
  letter-spacing: 0.03em;
  background: var(--color-surface);
  color: var(--color-text-secondary);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-pill);
}
</style>
