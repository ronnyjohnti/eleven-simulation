<template>
  <div class="px-4 lg:px-6 py-4 bg-surface-container-low flex flex-col gap-4 shadow-sm border-b border-outline-variant/15">
    <div class="flex flex-wrap items-center justify-between gap-4">
      <div class="flex items-center gap-3">
        <div class="w-10 h-10 rounded-xl bg-surface-container-high flex items-center justify-center text-primary shadow-inner">
          <span class="material-symbols-outlined text-[22px]">mark_email_unread</span>
        </div>
        <div>
          <div class="flex items-center gap-2">
            <h1 class="font-headline-md text-xl lg:text-2xl tracking-tight text-on-surface">
              {{ t('inbox.title') }}
            </h1>
            <span class="px-2 py-0.5 rounded-full bg-primary/15 text-primary font-data-mono text-[11px] uppercase">
              {{ t('inbox.routeBadge') }}
            </span>
          </div>
          <p class="font-body-sm text-xs text-on-surface-variant mt-0.5">
            {{ t('inbox.subtitle') }}
          </p>
        </div>
        <div
          v-if="unreadCount > 0"
          class="ml-2 px-2.5 py-1 rounded-full bg-error-container text-on-error-container font-label-xs text-[11px] tracking-wider uppercase flex items-center gap-1.5"
        >
          <span class="w-1.5 h-1.5 rounded-full bg-error animate-ping" />
          {{ t('inbox.unreadCountBadge', { count: unreadCount }, unreadCount) }}
        </div>
      </div>

      <!-- Action Utilities -->
      <div class="flex items-center gap-3">
        <div class="relative w-64">
          <span class="material-symbols-outlined absolute left-2.5 top-1/2 -translate-y-1/2 text-outline text-[18px]">
            search
          </span>
          <input
            :value="searchQuery"
            class="w-full pl-9 pr-3 py-1.5 rounded-lg bg-surface-container-highest font-body-sm text-xs text-on-surface placeholder:text-outline focus:outline-none focus:bg-surface-container focus:text-primary transition-all border border-outline-variant/20"
            :placeholder="t('inbox.searchPlaceholder')"
            type="text"
            @input="$emit('update:searchQuery', ($event.target as HTMLInputElement).value)"
          />
        </div>
        <button
          v-if="unreadCount > 0"
          type="button"
          class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container-high hover:bg-surface-container-highest text-on-surface-variant hover:text-on-surface font-label-md text-xs transition-colors cursor-pointer"
          @click="$emit('mark-all-read')"
        >
          <span class="material-symbols-outlined text-[16px] text-primary">done_all</span>
          {{ t('inbox.markAllRead') }}
        </button>
      </div>
    </div>

    <!-- Filter Tab Bar -->
    <div class="flex items-center gap-2 overflow-x-auto py-0.5 scrollbar-none">
      <button
        v-for="tab in filterTabs"
        :key="tab.id"
        type="button"
        class="px-3 py-1.5 rounded-lg font-label-md text-xs transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
        :class="
          selectedCategory === tab.id
            ? 'bg-surface-container-high text-primary shadow-sm font-semibold'
            : 'bg-surface-container hover:bg-surface-container-high text-on-surface-variant hover:text-on-surface'
        "
        @click="$emit('update:selectedCategory', tab.id)"
      >
        <span
          v-if="tab.dotClass"
          class="w-2 h-2 rounded-full shrink-0"
          :class="tab.dotClass"
        />
        <span>{{ tab.label }}</span>
        <span
          class="px-1.5 py-0.2 rounded text-[10px] font-data-mono"
          :class="
            selectedCategory === tab.id
              ? 'bg-surface-container-highest text-primary'
              : 'bg-surface-container-lowest text-on-surface-variant'
          "
        >
          {{ tab.count }}
        </span>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { InboxCategory } from '@eleven/shared-types'

interface TabOption {
  id: 'all' | InboxCategory
  label: string
  count: number
  dotClass: string
}

defineProps<{
  unreadCount: number
  searchQuery: string
  selectedCategory: 'all' | InboxCategory
  filterTabs: TabOption[]
}>()

defineEmits<{
  (e: 'update:searchQuery', val: string): void
  (e: 'update:selectedCategory', val: 'all' | InboxCategory): void
  (e: 'mark-all-read'): void
}>()

const { t } = useI18n()
</script>
