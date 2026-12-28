<template>
  <section class="flex flex-col gap-3">
    <h2 class="font-headline-sm text-base text-on-surface">
      {{ t('clubView.trophies', { count: trophies.length }) }}
    </h2>
    <p
      v-if="trophies.length === 0"
      class="p-8 text-center text-sm text-on-surface-variant bg-surface-container-low rounded-xl border border-outline-variant/15"
    >
      {{ t('clubView.noTrophies') }}
    </p>
    <ul v-if="types.length > 1" class="flex flex-wrap gap-2 text-xs text-on-surface">
      <li v-for="item in types" :key="item.type" class="px-2.5 py-1 rounded-lg bg-surface-container-high">
        {{ t(`titles.${item.type}`) }}: {{ item.count }}
      </li>
    </ul>
    <ul v-if="trophies.length > 0" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
      <li
        v-for="trophy in trophies"
        :key="trophy.id"
        class="flex items-center gap-3 p-4 bg-surface-container-low rounded-xl border border-outline-variant/15"
      >
        <span class="material-symbols-outlined text-[26px] text-tertiary-container">emoji_events</span>
        <span class="flex flex-col min-w-0">
          <strong class="text-sm text-on-surface truncate">{{ trophy.name }}</strong>
          <span class="text-xs text-on-surface-variant">
            <span class="font-data-mono">{{ trophy.year }}</span>
            <template v-if="trophy.type"> • {{ t(`titles.${trophy.type}`) }}</template>
          </span>
        </span>
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { TITLE_TYPES, type ClubTrophy } from '@eleven/shared-types'

const props = defineProps<{ trophies: ClubTrophy[] }>()

const { t } = useI18n()

const types = computed(() =>
  TITLE_TYPES.map((type) => ({
    type,
    count: props.trophies.filter((trophy) => trophy.type === type).length,
  })).filter(({ count }) => count > 0),
)
</script>
