<template>
  <section class="rounded-2xl bg-surface-container-low border border-outline-variant/15 p-3">
    <h3 class="pb-2 text-sm font-bold text-on-surface">{{ t('match.tacticsWindow.planned') }}</h3>
    <ul v-if="swaps.length" class="space-y-1" data-testid="planned-swaps">
      <li
        v-for="item in swaps"
        :key="item.swap.incomingPlayerId"
        class="flex items-center gap-2 pl-2 rounded-lg bg-surface-container text-xs"
      >
        <span class="flex-1 min-w-0 truncate">
          <span class="font-semibold text-primary">↑ {{ item.incoming }}</span>
          <span class="ml-2 text-on-surface-variant">↓ {{ item.outgoing }}</span>
        </span>
        <button
          type="button"
          class="w-8 h-8 grid place-items-center rounded-lg text-on-surface-variant hover:text-error cursor-pointer"
          :aria-label="t('match.tacticsWindow.undo', { player: item.incoming })"
          :title="t('match.tacticsWindow.undo', { player: item.incoming })"
          @click="$emit('undo', item.swap)"
        >
          <span class="material-symbols-outlined text-[18px]">undo</span>
        </button>
      </li>
    </ul>
    <p v-else class="text-xs text-on-surface-variant leading-snug">
      {{ t('match.tacticsWindow.hint') }}
    </p>
    <dl v-if="effects.length" class="mt-2 grid grid-cols-3 gap-2" data-testid="tactics-impact">
      <div v-for="effect in effects" :key="effect.key">
        <dt class="text-[11px] text-on-surface-variant">{{ effect.label }}</dt>
        <dd class="font-data text-sm font-bold" :class="effect.color">{{ effect.value }}</dd>
      </div>
    </dl>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { TacticsImpact } from '@eleven/simulation-engine'
import type { PlannedSwap } from '@/utils/matchDraft'

const props = defineProps<{
  swaps: { swap: PlannedSwap; incoming: string; outgoing: string }[]
  /** What the whole plan does to the strength of the team. */
  impact: TacticsImpact | null
}>()

defineEmits<{ undo: [swap: PlannedSwap] }>()

const { t, locale } = useI18n()

const effects = computed(() => {
  const { impact } = props
  if (!impact) return []
  const percent = new Intl.NumberFormat(locale.value, {
    style: 'percent',
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
    signDisplay: 'exceptZero',
  })
  return (['attack', 'defense', 'possession'] as const).map((key) => {
    const rounded = Math.round(impact[key] * 10) / 10
    return {
      key,
      label: t(`match.impact.${key}`),
      value: percent.format(rounded / 100),
      color: rounded > 0 ? 'text-primary' : rounded < 0 ? 'text-error' : 'text-on-surface-variant',
    }
  })
})
</script>
