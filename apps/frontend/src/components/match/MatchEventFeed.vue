<template>
  <section
    class="flex flex-col min-h-0 rounded-2xl bg-surface-container-low border border-outline-variant/15 p-3"
  >
    <h2 class="flex items-center gap-2 pb-2 font-headline text-sm font-bold text-on-surface">
      <span class="material-symbols-outlined text-secondary text-[18px]">feed</span>
      {{ t('match.minuteByMinute') }}
    </h2>
    <ol class="flex-1 min-h-0 overflow-y-auto space-y-1.5">
      <li
        v-for="(event, index) in newestFirst"
        :key="newestFirst.length - index"
        class="flex items-start gap-2 p-2 rounded-lg"
        :class="ROWS[event.type] ?? 'bg-surface-container'"
      >
        <span class="w-8 shrink-0 font-data text-xs font-bold text-secondary">{{ event.minute }}'</span>
        <span class="material-symbols-outlined text-[16px]" :class="ICONS[event.type]">
          {{ getMatchEventIcon(event.type) }}
        </span>
        <p class="text-xs text-on-surface leading-snug">{{ describeEvent(event) }}</p>
      </li>
      <li v-if="events.length === 0" class="text-xs text-on-surface-variant">
        {{ t('match.startingEvents') }}
      </li>
    </ol>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { MatchEvent } from '@eleven/shared-types'
import { getMatchEventIcon } from '@/utils/matchPitchSlots'

const ROWS: Partial<Record<MatchEvent['type'], string>> = {
  goal: 'bg-primary/15',
  red_card: 'bg-error/15',
}
const ICONS: Partial<Record<MatchEvent['type'], string>> = {
  goal: 'text-primary',
  yellow_card: 'text-tertiary-container',
  red_card: 'text-error',
  injury: 'text-error',
}

const props = defineProps<{
  events: MatchEvent[]
  describeEvent: (event: MatchEvent) => string
}>()

const { t } = useI18n()
/** What just happened is always in sight. */
const newestFirst = computed(() => [...props.events].reverse())
</script>
