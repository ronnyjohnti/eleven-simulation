<template>
  <button
    type="button"
    class="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left bg-surface-container-low border border-outline-variant/15 hover:border-primary/60 transition-colors cursor-pointer"
    :data-competition="item.id"
    @click="$emit('open')"
  >
    <span class="w-9 flex justify-center shrink-0">
      <CountryFlag v-if="item.country" :country="item.country" size="normal" />
      <span v-else class="material-symbols-outlined text-[22px] text-on-surface-variant">public</span>
    </span>
    <span class="flex-1 min-w-0">
      <span class="block font-semibold text-sm text-on-surface truncate">{{ item.name }}</span>
      <span class="block text-xs text-on-surface-variant">
        {{ place }} • {{ t(`patchEditor.catalog.disputes.${item.dispute}`) }}
      </span>
      <span v-if="!item.status.isReady" class="block text-xs text-error mt-0.5">
        {{ t(`patchEditor.cups.${item.status.key}`, item.status.params) }}
      </span>
    </span>
    <span class="hidden sm:flex flex-col items-end text-xs text-on-surface-variant whitespace-nowrap">
      <span v-if="item.clubs">{{ t('competitions.clubCount', { count: item.clubs }) }}</span>
      <span v-if="item.phases">
        {{ t('patchEditor.catalog.phaseCount', { count: item.phases }, item.phases) }}
      </span>
    </span>
    <span
      class="shrink-0 px-2 py-0.5 rounded-full text-[11px] font-semibold"
      :class="
        item.type === 'cup'
          ? 'bg-primary/15 text-primary'
          : 'bg-surface-container-highest text-on-surface'
      "
    >
      {{ t(`patchEditor.catalog.types.${item.type}`) }}
    </span>
    <span class="material-symbols-outlined text-[20px] text-on-surface-variant">chevron_right</span>
  </button>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import CountryFlag from '@/components/app/CountryFlag.vue'
import { useCountryName } from '@/composables/useCountryName'
import type { CatalogItem } from '@/utils/competitionCatalog'

const props = defineProps<{ item: CatalogItem }>()
defineEmits<{ open: [] }>()

const { t } = useI18n()
const countryName = useCountryName()

/** The country, with the division of a league, or the continent. */
const place = computed(() => {
  const { country, continent, tier } = props.item
  if (!country) {
    return continent
      ? t(`patchEditor.catalog.continents.${continent}`)
      : t('patchEditor.catalog.scopes.world')
  }
  const name = countryName(country)
  return tier ? `${name}, ${t('patchEditor.catalog.division', { tier })}` : name
})
</script>
