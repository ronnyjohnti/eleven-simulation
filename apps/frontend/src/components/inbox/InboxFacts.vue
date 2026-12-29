<template>
  <dl v-if="facts.length" class="grid grid-cols-1 sm:grid-cols-2 gap-3">
    <div
      v-for="fact in facts"
      :key="fact.label"
      class="flex items-center gap-3 p-4 rounded-xl bg-surface-container border border-outline-variant/15"
    >
      <span
        class="grid place-items-center w-10 h-10 rounded-lg shrink-0"
        :class="TONE_CLASSES[tone]"
      >
        <span class="material-symbols-outlined text-[22px]">{{ fact.icon }}</span>
      </span>
      <div class="flex flex-col min-w-0">
        <dt class="text-xs text-on-surface-variant">{{ t(`inbox.facts.${fact.label}`) }}</dt>
        <dd class="font-data-mono text-lg font-bold text-on-surface">{{ fact.value }}</dd>
      </div>
    </div>
  </dl>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { TONE_CLASSES, type InboxFact, type InboxTone } from '@/utils/inboxMessages'

defineProps<{ facts: InboxFact[]; tone: InboxTone }>()

const { t } = useI18n()
</script>
