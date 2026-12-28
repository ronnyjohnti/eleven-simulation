<template>
  <div class="bg-surface-container-lowest rounded-xl p-5 space-y-4 shadow-md border border-outline-variant/15">
    <!-- Header -->
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex items-center gap-2.5">
        <span class="material-symbols-outlined text-secondary text-[22px]">mail</span>
        <span class="font-headline-sm text-base text-on-surface">
          {{ t('dashboard.urgentMessages.title') }}
        </span>
      </div>
      <div class="flex items-center gap-2">
        <span
          v-if="unreadCount > 0"
          class="px-2 py-0.5 rounded bg-error/15 text-error font-label-xs text-[10px] font-bold"
        >
          {{ t('dashboard.urgentMessages.unreadCount', { count: unreadCount }, unreadCount) }}
        </span>
        <button
          v-if="unreadCount > 0"
          type="button"
          class="font-label-xs text-[11px] text-secondary hover:underline cursor-pointer"
          @click="$emit('mark-all-read')"
        >
          {{ t('dashboard.urgentMessages.markRead') }}
        </button>
        <RouterLink
          :to="{ name: 'inbox' }"
          class="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface-container-high hover:bg-surface-container-highest text-on-surface font-label-xs text-[11px] font-semibold transition-colors cursor-pointer"
        >
          <span>{{ t('dashboard.urgentMessages.openAll') }}</span>
          <span class="material-symbols-outlined text-[14px]">open_in_new</span>
        </RouterLink>
      </div>
    </div>

    <!-- Category Filter Pills -->
    <div class="flex flex-wrap items-center gap-1.5">
      <button
        v-for="cat in filterOptions"
        :key="cat.value"
        type="button"
        class="px-2.5 py-1 rounded-full font-label-xs text-[11px] transition-colors cursor-pointer"
        :class="
          selectedCategory === cat.value
            ? 'bg-primary text-on-primary font-bold'
            : 'bg-surface-container-low text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high'
        "
        @click="$emit('update:selectedCategory', cat.value)"
      >
        {{ cat.label }}
      </button>
    </div>

    <!-- Messages List -->
    <div v-if="messages.length === 0" class="py-8 text-center text-on-surface-variant text-sm">
      {{ t('dashboard.urgentMessages.empty') }}
    </div>

    <div v-else class="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
      <div
        v-for="msg in messages"
        :key="msg.id"
        class="p-3.5 rounded-xl bg-surface-container-low hover:bg-surface-container transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer border"
        :class="msg.read ? 'border-transparent' : 'border-primary/25'"
        @click="$emit('open', msg)"
      >
        <div class="flex items-start gap-3 min-w-0">
          <div
            class="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 mt-0.5"
            :class="iconStyle(msg.category).box"
          >
            <span class="material-symbols-outlined text-[18px]" :class="iconStyle(msg.category).text">
              {{ iconStyle(msg.category).icon }}
            </span>
          </div>
          <div class="flex flex-col min-w-0">
            <div class="flex items-center gap-2">
              <span
                v-if="!msg.read"
                class="w-2 h-2 rounded-full bg-primary shrink-0"
              />
              <span class="font-headline-sm text-sm text-on-surface truncate">
                {{ messageTitle(msg) }}
              </span>
            </div>
            <p class="font-body-sm text-xs text-on-surface-variant line-clamp-1 mt-0.5">
              {{ messageSubtitle(msg) }}
            </p>
            <div class="flex items-center gap-2 mt-1">
              <span class="font-label-xs text-[10px] text-outline uppercase">
                {{ categoryLabel(msg.category) }}
              </span>
              <span class="text-outline text-[10px]">•</span>
              <span class="font-data-mono text-[10px] text-outline">
                {{ formatDate(msg.date) }}
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          class="px-3 py-1.5 rounded-lg font-label-md text-xs font-semibold shrink-0 transition-colors cursor-pointer self-end sm:self-center"
          :class="
            msg.options && !msg.selectedOptionId
              ? 'bg-primary text-on-primary hover:bg-primary-container'
              : 'bg-surface-container-highest text-on-surface hover:bg-surface-bright'
          "
          @click.stop="$emit('open', msg)"
        >
          {{ actionLabel(msg) }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { messageSubtitle, messageTitle } from '@/utils/gameText'
import type { InboxCategory, InboxMessage } from '@eleven/shared-types'

interface Props {
  messages: InboxMessage[]
  selectedCategory: 'all' | InboxCategory
  unreadCount: number
}

defineProps<Props>()

defineEmits<{
  (e: 'open', msg: InboxMessage): void
  (e: 'mark-all-read'): void
  (e: 'update:selectedCategory', value: 'all' | InboxCategory): void
}>()

const { t, locale } = useI18n()

const filterOptions = computed<Array<{ value: 'all' | InboxCategory; label: string }>>(() => [
  { value: 'all', label: t('dashboard.urgentMessages.all') },
  { value: 'transfer', label: t('inbox.categories.transfer') },
  { value: 'match', label: t('inbox.categories.match') },
  { value: 'press', label: t('inbox.categories.press') },
  { value: 'locker_room', label: t('inbox.categories.locker_room') },
  { value: 'medical', label: t('inbox.categories.medical') },
  { value: 'finance', label: t('inbox.categories.finance') },
  { value: 'scout', label: t('inbox.categories.scout') },
  { value: 'board', label: t('inbox.categories.board') },
])

function categoryLabel(category: InboxCategory): string {
  const key = `inbox.categoryBadges.${category}`
  const val = t(key)
  return val !== key ? val : category.toUpperCase()
}

function iconStyle(category: InboxCategory): { icon: string; box: string; text: string } {
  switch (category) {
    case 'transfer':
      return { icon: 'swap_horiz', box: 'bg-secondary/15', text: 'text-secondary' }
    case 'medical':
      return { icon: 'medical_services', box: 'bg-error/15', text: 'text-error' }
    case 'press':
      return { icon: 'record_voice_over', box: 'bg-tertiary-container/15', text: 'text-tertiary-container' }
    case 'finance':
      return { icon: 'payments', box: 'bg-primary/15', text: 'text-primary' }
    case 'scout':
      return { icon: 'radar', box: 'bg-secondary/15', text: 'text-secondary' }
    case 'board':
      return { icon: 'gavel', box: 'bg-error/15', text: 'text-error' }
    case 'locker_room':
      return { icon: 'forum', box: 'bg-tertiary-container/15', text: 'text-tertiary-container' }
    default:
      return { icon: 'notifications', box: 'bg-surface-container-high', text: 'text-primary' }
  }
}

function actionLabel(msg: InboxMessage): string {
  if (msg.options && msg.options.length > 0 && !msg.selectedOptionId) return t('dashboard.urgentMessages.actRespond')
  if (msg.category === 'transfer') return t('dashboard.urgentMessages.actNegotiate')
  if (msg.category === 'medical') return t('dashboard.urgentMessages.actViewReport')
  return t('dashboard.urgentMessages.actOpen')
}

function formatDate(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10)
  return d.toLocaleDateString(locale.value, { day: '2-digit', month: 'short', timeZone: 'UTC' })
}
</script>
