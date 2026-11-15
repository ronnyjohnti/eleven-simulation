<template>
  <div class="player-row">
    <div class="main">
      <span class="name">{{ player.name }}</span>
      <span class="meta">
        <BasePill v-for="p in player.positions" :key="p.code">{{ p.code }}</BasePill>
        <span class="age">{{ player.age }}a</span>
      </span>
    </div>
    <div class="attrs">
      <slot name="attrs" />
    </div>
    <div class="actions">
      <slot name="actions" />
    </div>
  </div>
</template>

<script setup lang="ts">
import type { Player } from '@eleven/shared-types'
import BasePill from '@/components/base/BasePill.vue'

defineProps<{
  player: Player
}>()
</script>

<style scoped>
.player-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--spacing-sm);
  padding: 12px 16px;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-control);
  transition: box-shadow 150ms ease;
}
.player-row:hover {
  box-shadow: var(--shadow-card);
}
.main {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.name {
  font-weight: 600;
  color: var(--color-text);
}
.meta {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--color-text-secondary);
}
.age {
  font-family: var(--font-mono);
}
.attrs {
  display: flex;
  gap: 8px;
}
.actions {
  display: flex;
  gap: 8px;
}
</style>
