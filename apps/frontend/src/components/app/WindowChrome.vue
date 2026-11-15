<template>
  <div class="window-chrome" data-tauri-drag-region>
    <div class="lights" aria-hidden="true">
      <span class="light close" />
      <span class="light min" />
      <span class="light max" />
    </div>
    <span class="title">{{ title }}</span>
    <span class="spacer" aria-hidden="true" />
  </div>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    title?: string
  }>(),
  { title: 'Eleven — Flamengo • 11 vs 11' },
)
</script>

<style scoped>
.window-chrome {
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 12px;
  gap: 8px;
  background: var(--color-surface);
  border-bottom: 1px solid var(--color-border);
  flex-shrink: 0;
  user-select: none;
}
.lights {
  display: flex;
  align-items: center;
  gap: 6px;
}
.light {
  width: 12px;
  height: 12px;
  border-radius: 9999px;
  display: inline-block;
}
.light.close {
  background: #ff5f56;
}
.light.min {
  background: #ffbd2e;
}
.light.max {
  background: #27c93f;
}
.title {
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--color-text-secondary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.spacer {
  width: 48px;
  flex-shrink: 0;
}
</style>
