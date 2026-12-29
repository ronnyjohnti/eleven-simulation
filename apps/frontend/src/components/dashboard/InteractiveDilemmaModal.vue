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
            {{ categoryLabel(message.category) }}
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

      <!-- Dilemas / Coletivas Interativas -->
      <div
        v-if="message.options && message.options.length > 0"
        class="space-y-3 pt-2 border-t border-outline-variant/15"
      >
        <h4 class="font-label-xs text-xs uppercase tracking-wider text-secondary font-bold">
          {{ message.selectedOptionId ? t('dashboard.inboxDialog.responseRecorded') : t('dashboard.inboxDialog.chooseResponse') }}
        </h4>

        <div v-if="!message.selectedOptionId" class="space-y-2">
          <button
            v-for="opt in message.options"
            :key="opt.id"
            type="button"
            class="w-full text-left p-3 rounded-xl bg-surface-container hover:bg-surface-container-high border border-outline-variant/20 hover:border-primary/40 text-sm text-on-surface transition-all cursor-pointer"
            @click="$emit('select-option', message, opt)"
          >
            {{ optionLabel(opt) }}
          </button>
        </div>
        <div
          v-else
          class="p-3.5 rounded-xl bg-primary/10 border border-primary/25 space-y-1"
        >
          <p class="font-headline-sm text-sm text-primary">
            {{ selectedOption ? optionLabel(selectedOption) : '' }}
          </p>
          <p class="font-body-sm text-xs text-on-surface-variant">
            {{ selectedOption ? optionResponse(selectedOption) : '' }}
          </p>
        </div>
      </div>

      <footer class="pt-3 border-t border-outline-variant/15 flex items-center justify-end gap-2.5">
        <button
          v-if="message.actionRoute"
          type="button"
          class="px-4 py-2 rounded-lg bg-secondary text-on-secondary font-label-md text-xs font-bold hover:opacity-90 transition-opacity cursor-pointer"
          @click="$emit('navigate', message.actionRoute)"
        >
          {{ t('dashboard.inboxDialog.accessRelatedPage') }}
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
  optionLabel,
  optionResponse,
} from '@/utils/gameText'
import type { InboxCategory, InboxMessage, InboxOption } from '@eleven/shared-types'

const props = defineProps<{
  message: InboxMessage | null
}>()

defineEmits<{
  (e: 'close'): void
  (e: 'navigate', route: string): void
  (e: 'select-option', message: InboxMessage, option: InboxOption): void
}>()

const { t, d } = useI18n()

const selectedOption = computed(() =>
  props.message?.options?.find((opt) => opt.id === props.message?.selectedOptionId),
)

const formattedDate = computed(() => {
  if (!props.message?.date) return ''
  try {
    return d(new Date(props.message.date), 'short')
  } catch {
    return props.message.date.slice(0, 10)
  }
})

function categoryLabel(category: InboxCategory): string {
  const map: Record<InboxCategory, string> = {
    match: t('inbox.categories.match'),
    transfer: t('inbox.categories.transfer'),
    scout: t('inbox.categories.scout'),
    medical: t('inbox.categories.medical'),
    youth: t('inbox.categories.youth'),
    competition: t('inbox.categories.competition'),
    fifa: t('inbox.categories.fifa'),
    finance: t('inbox.categories.finance'),
    press: t('inbox.categories.press'),
    locker_room: t('inbox.categories.lockerRoom'),
    board: t('inbox.categories.board'),
  }
  return map[category] ?? category.toUpperCase()
}
</script>
