<template>
  <section
    class="lg:col-span-5 rounded-2xl bg-surface-container-low border border-outline-variant/15 p-5 shadow-xl flex flex-col justify-between gap-3"
  >
    <div class="flex flex-col gap-2.5">
      <div class="flex items-center justify-between pb-2 border-b border-outline-variant/15">
        <div class="flex items-center gap-2">
          <span class="material-symbols-outlined text-tertiary-container text-[20px]">mic</span>
          <span class="font-headline text-sm font-bold text-on-surface">
            {{ t('match.pressConference') }}
          </span>
        </div>
        <span
          class="px-2 py-0.5 rounded font-data text-[10px] font-bold uppercase tracking-wider"
          :class="
            pressResolved ? 'bg-primary/20 text-primary' : 'bg-error/20 text-error animate-pulse'
          "
        >
          {{ pressResolved ? t('match.pressResolvedBadge') : t('match.pressRequiredBadge') }}
        </span>
      </div>

      <div
        class="p-3 rounded-xl bg-surface-container border border-outline-variant/15 flex flex-col gap-1"
      >
        <span class="font-data text-[11px] text-outline font-bold">
          {{ t('match.pressJournalist') }}
        </span>
        <p class="font-body text-xs text-on-surface italic leading-relaxed">
          "{{ questionText }}"
        </p>
      </div>

      <div class="flex flex-col gap-2">
        <button
          v-for="(ans, idx) in answers"
          :key="idx"
          type="button"
          class="text-left p-2.5 rounded-xl border transition-all flex flex-col gap-0.5"
          :class="
            selectedIndex === idx
              ? 'bg-primary/15 border-primary shadow-sm'
              : 'bg-surface-container border-outline-variant/10 hover:bg-surface-container-high'
          "
          :disabled="pressResolved"
          @click="emit('choose-response', idx)"
        >
          <span class="font-headline text-xs text-on-surface font-semibold leading-tight">
            "{{ ans.text }}"
          </span>
          <span class="font-data text-[10px] text-primary font-bold">
            {{ ans.impact }}
          </span>
        </button>
      </div>
    </div>

    <div class="pt-2 border-t border-outline-variant/15 flex flex-col gap-2">
      <button
        v-if="!pressResolved"
        type="button"
        class="w-full py-2 px-3 rounded-xl bg-surface-container-high hover:bg-surface-container-highest text-secondary border border-outline-variant/20 font-headline text-xs font-bold transition-all flex items-center justify-center gap-2"
        @click="emit('delegate')"
      >
        <span class="material-symbols-outlined text-[18px]">support_agent</span>
        <span>{{ t('match.pressDelegate') }}</span>
      </button>

      <div
        v-if="pressResolved"
        class="p-2.5 rounded-xl bg-primary/10 border border-primary/25 flex items-center gap-2 text-primary font-data text-xs font-semibold"
      >
        <span class="material-symbols-outlined text-[18px]">check_circle</span>
        <span class="truncate">{{ feedbackMessage }}</span>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'

defineProps<{
  pressResolved: boolean
  questionText: string
  answers: Array<{ text: string; impact: string }>
  selectedIndex: number | null
  feedbackMessage: string
}>()

const emit = defineEmits<{
  'choose-response': [index: number]
  delegate: []
}>()

const { t } = useI18n()
</script>
