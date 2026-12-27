<template>
  <div class="xl:col-span-4 flex flex-col gap-4">
    <!-- Feed Minuto a Minuto -->
    <div
      class="rounded-2xl bg-surface-container-low border border-outline-variant/15 p-4 lg:p-5 shadow-xl flex flex-col h-[380px]"
    >
      <div
        class="flex items-center justify-between pb-3 mb-2 border-b border-outline-variant/10"
      >
        <div class="flex items-center gap-2">
          <span class="material-symbols-outlined text-secondary text-[20px]">feed</span>
          <span class="font-headline text-sm font-bold text-on-surface">
            {{ t('match.minuteByMinute') }}
          </span>
        </div>
        <span
          class="font-data text-[10px] font-bold uppercase tracking-wider text-primary animate-pulse"
        >
          {{ t('match.broadcasting') }}
        </span>
      </div>

      <div class="overflow-y-auto space-y-2 pr-1 flex-1">
        <div
          v-for="(e, i) in events"
          :key="i"
          class="p-2.5 rounded-xl border border-outline-variant/10 flex items-start gap-2.5 transition-colors"
          :class="
            e.type === 'goal'
              ? 'bg-primary/10 border-primary/30'
              : e.type === 'yellow_card'
                ? 'bg-tertiary-container/10 border-tertiary-container/30'
                : e.type === 'red_card'
                  ? 'bg-error-container/20 border-error/30'
                  : 'bg-surface-container hover:bg-surface-container-high'
          "
        >
          <span
            class="px-2 py-0.5 rounded font-data text-xs font-bold shrink-0"
            :class="
              e.type === 'goal'
                ? 'bg-primary text-on-primary'
                : e.type === 'yellow_card'
                  ? 'bg-tertiary-container text-on-tertiary'
                  : e.type === 'red_card'
                    ? 'bg-error text-on-error'
                    : 'bg-surface-container-highest text-secondary'
            "
          >
            {{ e.minute }}'
          </span>

          <div class="flex flex-col min-w-0">
            <div class="flex items-center gap-1.5">
              <span class="material-symbols-outlined text-[16px]">
                {{ getEventIcon(e.type) }}
              </span>
              <span
                class="font-headline text-xs font-bold"
                :class="e.type === 'goal' ? 'text-primary' : 'text-on-surface'"
              >
                {{ getEventHeadline(e) }}
              </span>
            </div>
            <span class="font-body text-xs text-on-surface-variant leading-relaxed mt-0.5">
              {{ describeEvent(e) }}
            </span>
          </div>
        </div>

        <div
          v-if="events.length === 0"
          class="flex flex-col items-center justify-center h-full text-on-surface-variant text-xs italic"
        >
          {{ t('match.startingEvents') }}
        </div>
      </div>
    </div>

    <!-- Alerta do Auxiliar Técnico -->
    <div
      class="p-4 rounded-2xl bg-surface-container-low border border-outline-variant/15 shadow-xl flex flex-col gap-2.5"
    >
      <div class="flex items-center gap-2">
        <span class="material-symbols-outlined text-tertiary-container text-[20px]">warning</span>
        <span
          class="font-headline text-xs text-tertiary-container font-bold uppercase tracking-wider"
        >
          {{ t('match.assistantAlert') }}
        </span>
      </div>
      <p class="font-body text-xs text-on-surface-variant leading-relaxed">
        {{ adviceText }}
      </p>
      <button
        v-if="canSubstitute"
        type="button"
        class="mt-1 w-full py-2 px-3 rounded-xl bg-tertiary-container text-on-tertiary font-data text-xs font-bold hover:brightness-110 flex items-center justify-center gap-1.5"
        @click="emit('open-subs')"
      >
        <span class="material-symbols-outlined text-[16px]">swap_horiz</span>
        <span>{{ t('match.openSubs') }}</span>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { MatchEvent } from '@eleven/shared-types'
import { getMatchEventIcon as getEventIcon } from '@/utils/matchPitchSlots'

defineProps<{
  events: MatchEvent[]
  adviceText: string
  canSubstitute: boolean
  getEventHeadline: (event: MatchEvent) => string
  describeEvent: (event: MatchEvent) => string
}>()

const emit = defineEmits<{
  'open-subs': []
}>()

const { t } = useI18n()
</script>
