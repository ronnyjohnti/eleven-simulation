<template>
  <div class="base-table bg-surface-container-low border border-outline-variant rounded-lg overflow-hidden flex flex-col">
    <!-- Header bar (if title or header slots provided) -->
    <div
      v-if="title || icon || $slots['header-actions'] || $slots['header-title']"
      class="p-3 bg-surface-container flex items-center justify-between border-b border-outline-variant shrink-0"
    >
      <div class="flex items-center gap-2">
        <slot name="header-title">
          <span v-if="icon" class="material-symbols-outlined text-[20px] text-primary">{{ icon }}</span>
          <span v-if="title" class="text-label-md font-label-md uppercase tracking-wider text-on-surface font-semibold">
            {{ title }}
          </span>
          <span v-if="count !== undefined" class="text-label-xs font-label-xs text-outline">
            ({{ count }})
          </span>
        </slot>
      </div>
      <div v-if="$slots['header-actions']" class="flex items-center gap-2">
        <slot name="header-actions" />
      </div>
    </div>

    <!-- Table scroll container -->
    <div v-if="!empty" class="overflow-x-auto">
      <table class="w-full text-left border-collapse text-body-sm font-body-sm">
        <slot />
      </table>
    </div>

    <!-- Empty state -->
    <div
      v-else
      class="p-8 text-center text-outline text-body-sm flex flex-col items-center gap-2"
    >
      <slot name="empty">
        <span class="material-symbols-outlined text-3xl">{{ emptyIcon || 'inbox' }}</span>
        <p>{{ emptyMessage || t('common.empty') }}</p>
      </slot>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'

defineProps<{
  title?: string
  icon?: string
  count?: number | string
  empty?: boolean
  emptyMessage?: string
  emptyIcon?: string
}>()

const { t } = useI18n()
</script>

<style scoped>
:deep(thead tr) {
  border-bottom: 1px solid var(--color-outline-variant);
  background-color: var(--color-surface-container);
  color: var(--color-on-surface-variant);
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

:deep(th) {
  padding: 0.625rem 0.75rem;
  font-weight: 600;
}

:deep(tbody) {
  border-top: 1px solid var(--color-outline-variant);
}

:deep(tbody tr) {
  border-bottom: 1px solid rgba(59, 74, 61, 0.3);
  transition: background-color 150ms ease;
  color: var(--color-on-surface);
}

:deep(tbody tr:hover) {
  background-color: var(--color-surface-container);
}

:deep(td) {
  padding: 0.625rem 0.75rem;
}
</style>
