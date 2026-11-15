<template>
  <div class="stat-card">
    <div class="label">{{ label }}</div>
    <div class="value"><slot /></div>
    <div v-if="$slots.hint" class="hint"><slot name="hint" /></div>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  label: string
}>()
</script>

<style scoped>
.stat-card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  box-shadow: var(--shadow-card);
  padding: var(--card-padding);
}
.label {
  font-family: var(--font-mono);
  font-size: 12px;
  font-weight: 600;
  color: var(--color-text-secondary);
  text-transform: uppercase;
  letter-spacing: 0.04em;
  margin-bottom: 8px;
}
.value {
  font-family: var(--font-display);
  font-size: 28px;
  font-weight: 500;
  color: var(--color-text);
  line-height: 1;
}
.hint {
  margin-top: 8px;
  font-size: 12px;
  color: var(--color-text-secondary);
}
</style>
