<template>
  <header class="app-header">
    <div class="left">
      <div v-if="club" class="club">
        <span class="club-name">{{ club.name }}</span>
        <span class="club-short">{{ club.shortName }}</span>
      </div>
      <div v-if="club" class="divider" />
      <div class="date">
        <span class="date-main">{{ formattedDate }}</span>
        <span class="date-label">{{ t('calendar.title') }}</span>
      </div>
    </div>
    <div class="right">
      <slot name="actions" />
    </div>
  </header>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Club } from '@eleven/shared-types'

const props = defineProps<{
  club?: Club | null | undefined
  currentDate?: string | undefined
}>()

const { t, d } = useI18n()

const formattedDate = computed(() => {
  if (!props.currentDate) return ''
  try {
    return d(new Date(props.currentDate), 'short')
  } catch {
    return new Date(props.currentDate).toLocaleDateString()
  }
})
</script>

<style scoped>
.app-header {
  height: 48px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 12px;
  background: var(--color-surface);
  border-bottom: 1px solid var(--color-border);
  flex-shrink: 0;
}
.left {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}
.club {
  display: flex;
  flex-direction: row;
  align-items: baseline;
  gap: 6px;
  min-width: 0;
}
.club-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--color-text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.club-short {
  font-size: 10px;
  color: var(--color-text-secondary);
  font-family: var(--font-mono);
  white-space: nowrap;
}
.divider {
  width: 1px;
  height: 20px;
  background: var(--color-border);
  flex-shrink: 0;
}
.date {
  display: flex;
  flex-direction: row;
  align-items: baseline;
  gap: 6px;
  white-space: nowrap;
}
.date-main {
  font-size: 12px;
  font-weight: 600;
  color: var(--color-text);
}
.date-label {
  font-size: 11px;
  color: var(--color-text-secondary);
}
.right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}
</style>
