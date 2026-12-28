<template>
  <div class="flex flex-col gap-2.5 overflow-y-auto max-h-[820px] pr-1">
    <div class="flex items-center justify-between px-1 pb-1">
      <span class="font-label-xs text-[11px] uppercase tracking-wider text-outline font-semibold">
        {{ t('inbox.priorityFeed') }}
      </span>
      <span class="font-data-mono text-[11px] text-on-surface-variant">
        {{ t('inbox.synchronized') }} • {{ currentTimeFormatted }}
      </span>
    </div>

    <div v-if="messages.length === 0" class="py-12 text-center text-on-surface-variant font-body-sm text-sm">
      <span class="material-symbols-outlined text-[36px] text-outline mb-2">inbox</span>
      <p>{{ t('inbox.noMessages') }}</p>
    </div>

    <!-- Message Item Cards -->
    <div
      v-for="msg in messages"
      :key="msg.id"
      class="group relative p-3.5 rounded-xl transition-all cursor-pointer border"
      :class="[
        activeId === msg.id
          ? 'bg-surface-container-high shadow-md border-primary/40'
          : msg.read
            ? 'bg-surface-container-low hover:bg-surface-container border-outline-variant/15'
            : 'bg-surface-container hover:bg-surface-container-high border-primary/25 shadow-xs'
      ]"
      @click="$emit('select', msg)"
    >
      <!-- Active Pin Bar Indicator -->
      <div
        v-if="activeId === msg.id"
        class="absolute left-0 top-3 bottom-3 w-1 bg-primary rounded-r-full shadow-[0_0_8px_rgba(0,230,118,0.7)]"
      />

      <div class="flex items-start justify-between gap-2 mb-1.5" :class="activeId === msg.id ? 'pl-2' : ''">
        <div class="flex items-center gap-1.5 flex-wrap">
          <span
            class="px-2 py-0.5 rounded-md font-label-xs text-[10px] uppercase font-bold tracking-wider"
            :class="categoryBadgeStyle(msg.category)"
          >
            {{ categoryLabel(msg.category) }}
          </span>
          <span
            v-if="!msg.read"
            class="px-1.5 py-0.5 rounded-md bg-error/20 text-error font-label-xs text-[10px] font-bold uppercase tracking-wider animate-pulse"
          >
            {{ t('inbox.urgent') }}
          </span>
          <span
            v-if="msg.selectedOptionId === 'accepted'"
            class="px-1.5 py-0.5 rounded-md bg-primary/20 text-primary font-label-xs text-[10px] font-bold uppercase tracking-wider"
          >
            ✓ {{ t('inbox.proposalStatus.statusAccepted') }}
          </span>
          <span
            v-else-if="msg.selectedOptionId === 'rejected'"
            class="px-1.5 py-0.5 rounded-md bg-error/20 text-error font-label-xs text-[10px] font-bold uppercase tracking-wider"
          >
            ✕ {{ t('inbox.proposalStatus.statusRejected') }}
          </span>
          <span
            v-else-if="msg.selectedOptionId === 'countered'"
            class="px-1.5 py-0.5 rounded-md bg-secondary/20 text-secondary font-label-xs text-[10px] font-bold uppercase tracking-wider"
          >
            {{ t('inbox.proposalStatus.statusCountered') }}
          </span>
          <span
            v-else-if="msg.selectedOptionId === 'deferred'"
            class="px-1.5 py-0.5 rounded-md bg-surface-container-highest text-secondary font-label-xs text-[10px] font-bold uppercase tracking-wider"
          >
            ⏸ {{ t('inbox.proposalStatus.statusDeferred') }}
          </span>
        </div>
        <div class="flex items-center gap-1.5">
          <span
            v-if="!msg.read"
            class="w-2 h-2 rounded-full bg-primary shadow-[0_0_6px_rgba(0,230,118,0.8)]"
          />
          <span class="font-data-mono text-[10px] text-on-surface-variant">
            {{ formatCleanDateShort(msg.date) }}
          </span>
        </div>
      </div>

      <div :class="activeId === msg.id ? 'pl-2' : ''">
        <h4
          class="font-headline-sm text-sm leading-snug line-clamp-1 transition-colors"
          :class="activeId === msg.id ? 'text-primary' : 'text-on-surface group-hover:text-primary'"
        >
          {{ messageTitle(msg) }}
        </h4>
        <p class="font-body-sm text-xs text-on-surface-variant mt-1 line-clamp-2">
          {{ messageSubtitle(msg) }}
        </p>

        <!-- Bottom Context Pill if Interactive Dilemma -->
        <div
          v-if="msg.options && msg.options.length > 0"
          class="flex items-center justify-between mt-2.5 pt-2 bg-surface-container-highest/60 -mx-1 px-2.5 py-1.5 rounded-lg text-xs"
        >
          <div class="flex items-center gap-1.5">
            <span class="material-symbols-outlined text-[15px] text-primary">live_help</span>
            <span class="font-label-md text-xs text-on-surface">
              {{ msg.selectedOptionId ? t('dashboard.inboxDialog.responseRecorded') : t('dashboard.inboxDialog.chooseResponse') }}
            </span>
          </div>
          <span
            v-if="!msg.selectedOptionId"
            class="font-data-mono text-[11px] text-tertiary font-bold"
          >
            {{ t('inbox.urgent') }}
          </span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { messageSubtitle, messageTitle } from '@/utils/gameText'
import type { InboxCategory, InboxMessage } from '@eleven/shared-types'

defineProps<{
  messages: InboxMessage[]
  activeId: string | null
  currentTimeFormatted: string
}>()

defineEmits<{
  (e: 'select', msg: InboxMessage): void
}>()

const { t, locale } = useI18n()

function categoryLabel(category: InboxCategory): string {
  const key = `inbox.categoryBadges.${category}`
  const val = t(key)
  return val !== key ? val : category.toUpperCase()
}

function categoryBadgeStyle(category: InboxCategory): string {
  switch (category) {
    case 'transfer':
      return 'bg-secondary-container/20 text-secondary'
    case 'medical':
      return 'bg-error-container/30 text-error'
    case 'finance':
      return 'bg-tertiary-container/20 text-tertiary'
    case 'scout':
      return 'bg-secondary-fixed-dim/20 text-secondary'
    case 'match':
      return 'bg-primary-container/20 text-primary'
    case 'board':
      return 'bg-error-container/30 text-error'
    case 'press':
      return 'bg-secondary/20 text-secondary'
    default:
      return 'bg-surface-container-highest text-on-surface-variant'
  }
}

function formatCleanDateShort(iso?: string): string {
  if (!iso) return ''
  try {
    const dt = new Date(iso)
    if (isNaN(dt.getTime())) return iso.slice(0, 10)
    return dt.toLocaleDateString(locale.value, { day: '2-digit', month: 'short', timeZone: 'UTC' })
  } catch {
    return iso ? iso.slice(0, 10) : ''
  }
}
</script>
