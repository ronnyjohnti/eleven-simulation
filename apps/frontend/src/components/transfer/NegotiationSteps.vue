<template>
  <ol
    class="grid grid-cols-2 bg-surface-container-lowest border-b border-outline-variant shrink-0"
  >
    <li
      v-for="step in STEPS"
      :key="step.stage"
      class="px-4 sm:px-6 py-3 flex items-center gap-3 border-b-2 min-w-0"
      :class="step.stage === stage ? 'border-primary bg-surface-container-high/40' : 'border-transparent'"
      :aria-current="step.stage === stage ? 'step' : undefined"
    >
      <span
        class="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold font-data-mono shrink-0"
        :class="step.stage <= stage ? 'bg-primary text-on-primary' : 'bg-surface-container text-outline'"
      >
        <span v-if="step.stage < stage" class="material-symbols-outlined text-[14px]">check</span>
        <span v-else-if="step.stage > stage" class="material-symbols-outlined text-[14px]">lock</span>
        <template v-else>{{ step.stage }}</template>
      </span>
      <span class="flex flex-col min-w-0">
        <strong
          class="text-xs"
          :class="step.stage === stage ? 'text-primary' : 'text-on-surface-variant'"
        >
          {{ t(step.title) }}
        </strong>
        <span class="text-[11px] text-outline hidden sm:block">{{ hintOf(step) }}</span>
      </span>
    </li>
  </ol>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'

const STEPS = [
  { stage: 1, title: 'transfers.stage1Title', hint: 'transfers.stage1Desc' },
  { stage: 2, title: 'transfers.stage2Title', hint: 'transfers.stage2Desc' },
]

/** A purchase is agreed first with the club, and then with the player. */
const props = defineProps<{ stage: 1 | 2 }>()

const { t } = useI18n()

function hintOf({ stage, hint }: (typeof STEPS)[number]) {
  if (stage < props.stage) return t('transfers.status.accepted')
  return t(stage > props.stage ? 'transfers.stage2Locked' : hint)
}
</script>
