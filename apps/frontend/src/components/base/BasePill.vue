<template>
  <span class="base-pill"><slot /></span>
</template>

<script setup lang="ts">
defineProps<{
  tone?: 'default' | 'accent' | 'primary'
}>()
</script>

<style scoped>
.base-pill {
  display: inline-flex;
  align-items: center;
  padding: 4px 10px;
  font-family: var(--font-mono);
  font-size: 12px;
  font-weight: 600;
  line-height: 1.2;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  background: var(--color-surface-muted);
  color: var(--color-text-secondary);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-pill);
}
</style>
