<template>
  <div
    class="p-3.5 rounded-xl bg-surface-container-high border border-outline-variant/20 flex flex-col gap-2 mt-1"
  >
    <div class="flex items-center justify-between gap-3">
      <span class="font-data text-[10px] text-outline uppercase tracking-wider font-bold">
        {{ t('match.projectedImpact') }}
      </span>
      <span v-if="impact" class="font-data text-[10px] text-on-surface-variant">
        {{ t('match.subPair', { incoming: incomingName, outgoing: outgoingName }) }}
      </span>
    </div>
    <div v-if="impact" class="grid grid-cols-3 gap-2" data-testid="substitution-impact">
      <div v-for="item in items" :key="item.key" class="flex flex-col">
        <span class="font-body text-xs text-on-surface-variant">{{ item.label }}</span>
        <span class="font-data text-sm font-bold" :class="item.colorClass">{{ item.value }}</span>
      </div>
    </div>
    <p v-else class="font-body text-xs text-on-surface-variant leading-relaxed">
      {{ t('match.impactHint') }}
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { SubstitutionImpact } from '@eleven/simulation-engine'

const props = defineProps<{
  impact: SubstitutionImpact | null
  incomingName: string
  outgoingName: string
}>()

const { t, locale } = useI18n()

const items = computed(() => {
  const impact = props.impact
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
      colorClass:
        rounded > 0 ? 'text-primary' : rounded < 0 ? 'text-error' : 'text-on-surface-variant',
    }
  })
})
</script>
