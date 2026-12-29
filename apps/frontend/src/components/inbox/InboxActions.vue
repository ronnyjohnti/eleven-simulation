<template>
  <footer
    class="flex flex-wrap items-center justify-end gap-2 pt-4 border-t border-outline-variant/15"
  >
    <RouterLink
      v-for="(action, index) in actions"
      :key="action.label"
      :to="action.to"
      class="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold transition-colors"
      :class="
        index === 0
          ? 'bg-primary text-on-primary hover:opacity-90'
          : 'bg-surface-container-high text-on-surface hover:bg-surface-container-highest'
      "
    >
      <span class="material-symbols-outlined text-[18px]">{{ action.icon }}</span>
      {{ t(`inbox.actions.${action.label}`) }}
    </RouterLink>
    <button
      type="button"
      class="px-4 py-2 rounded-lg text-xs font-semibold text-on-surface-variant hover:bg-surface-container-high transition-colors cursor-pointer"
      @click="$emit('close')"
    >
      {{ t('inbox.actions.close') }}
    </button>
  </footer>
</template>

<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { InboxAction } from '@/utils/inboxMessages'

defineProps<{ actions: InboxAction[] }>()
defineEmits<{ close: [] }>()

const { t } = useI18n()
</script>
