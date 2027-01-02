<template>
  <div class="flex items-center gap-4">
    <div
      v-for="counter in counters"
      :key="counter.id"
      class="flex flex-col sm:flex-row sm:items-center gap-0.5 sm:gap-2"
      :data-testid="`${counter.id}-left`"
      :data-left="counter.left"
    >
      <span class="text-[11px] text-on-surface-variant">{{ counter.label }}</span>
      <span class="flex items-center gap-1" role="img" :aria-label="counter.title" :title="counter.title">
        <span
          v-for="index in counter.max"
          :key="index"
          class="w-2.5 h-2.5 rounded-full border"
          :class="
            index <= counter.left
              ? 'bg-primary border-primary'
              : index <= counter.before
                ? 'bg-tertiary-container border-tertiary-container'
                : 'border-outline'
          "
        />
      </span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { ChangesLeft } from '@eleven/simulation-engine'

const props = defineProps<{
  changesLeft: ChangesLeft
  /** With what is planned already taken off. */
  substitutions: number
  stops: number
}>()

const { t } = useI18n()

const counters = computed(() =>
  (
    [
      ['substitutions', props.substitutions, props.changesLeft.maxSubstitutions],
      ['stops', props.stops, props.changesLeft.maxStops],
    ] as const
  ).map(([id, left, max]) => ({
    id,
    left,
    max,
    before: props.changesLeft[id],
    label: t(`match.tacticsWindow.${id}`),
    title: t('match.tacticsWindow.left', { count: left, max }),
  })),
)
</script>
