<template>
  <div
    v-if="message"
    class="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
    @mousedown.self="$emit('close')"
  >
    <div
      class="w-full max-w-xl bg-surface-container-lowest border border-outline-variant/25 rounded-2xl p-6 shadow-2xl space-y-4"
    >
      <header class="flex items-center justify-between gap-3">
        <div class="flex items-center gap-2">
          <span class="px-2.5 py-0.5 rounded bg-primary/15 text-primary font-label-xs text-[11px] font-bold uppercase">
            {{ t(`inbox.categories.${message.category}`) }}
          </span>
          <span class="font-data-mono text-xs text-outline">
            {{ formattedDate }}
          </span>
        </div>
        <button
          type="button"
          class="w-8 h-8 rounded-lg bg-surface-container-high hover:bg-surface-bright text-on-surface-variant hover:text-on-surface flex items-center justify-center cursor-pointer"
          :aria-label="t('dashboard.inboxDialog.close')"
          @click="$emit('close')"
        >
          <span class="material-symbols-outlined text-[18px]">close</span>
        </button>
      </header>

      <div>
        <h2 class="font-headline-md text-xl text-on-surface leading-snug">
          {{ messageTitle(message) }}
        </h2>
        <p class="font-body-sm text-sm text-on-surface-variant mt-1">
          {{ messageSubtitle(message) }}
        </p>
      </div>

      <div
        v-if="messageBody(message)"
        class="p-4 rounded-xl bg-surface-container-low text-sm text-on-surface leading-relaxed"
      >
        {{ messageBody(message) }}
      </div>

      <InboxOptions :message="message" @select="$emit('select-option', message, $event)" />

      <footer class="pt-3 border-t border-outline-variant/15 flex items-center justify-end gap-2.5">
        <button
          v-for="action in actions"
          :key="action.label"
          type="button"
          class="px-4 py-2 rounded-lg bg-secondary text-on-secondary font-label-md text-xs font-bold hover:opacity-90 transition-opacity cursor-pointer"
          @click="$emit('navigate', action.to)"
        >
          {{ t(`inbox.actions.${action.label}`) }}
        </button>
        <button
          type="button"
          class="px-4 py-2 rounded-lg bg-surface-container-high hover:bg-surface-bright text-on-surface font-label-md text-xs font-semibold transition-colors cursor-pointer"
          @click="$emit('close')"
        >
          {{ t('dashboard.inboxDialog.close') }}
        </button>
      </footer>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  messageBody,
  messageSubtitle,
  messageTitle,
} from '@/utils/gameText'
import type { RouteLocationRaw } from 'vue-router'
import { actionsOf } from '@/utils/inboxMessages'
import InboxOptions from '@/components/inbox/InboxOptions.vue'
import type { InboxMessage, InboxOption } from '@eleven/shared-types'

const props = defineProps<{
  message: InboxMessage | null
}>()

defineEmits<{
  (e: 'close'): void
  (e: 'navigate', route: RouteLocationRaw): void
  (e: 'select-option', message: InboxMessage, option: InboxOption): void
}>()

const { t, d } = useI18n()
const actions = computed(() =>
  props.message ? actionsOf(props.message, () => undefined).slice(0, 2) : [],
)

const formattedDate = computed(() => {
  if (!props.message?.date) return ''
  try {
    return d(new Date(props.message.date), 'short')
  } catch {
    return props.message.date.slice(0, 10)
  }
})
</script>
