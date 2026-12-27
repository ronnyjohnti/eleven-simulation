<template>
  <article
    class="flex flex-wrap items-center justify-between gap-3 p-3 rounded-lg bg-surface-container"
  >
    <div class="flex flex-col gap-0.5 min-w-0">
      <span class="text-[11px] uppercase font-semibold text-on-surface-variant">
        {{ t(`finances.sponsorDeals.types.${sponsor.type}`) }}
      </span>
      <strong class="text-sm text-on-surface">{{ sponsor.sponsorName }}</strong>
      <slot />
    </div>
    <div class="flex items-center gap-4 ml-auto">
      <strong class="font-data-mono text-sm text-on-surface whitespace-nowrap">
        {{ t('finances.sponsorDeals.perYear', { value: formatCurrencyBRL(sponsor.value) }) }}
      </strong>
      <slot name="action" />
    </div>
  </article>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { Sponsorship } from '@eleven/shared-types'
import { formatCurrencyBRL } from '@/utils/formatters'

defineProps<{ sponsor: Sponsorship }>()

const { t } = useI18n()
</script>
