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
    <ul v-else class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
      <li
        v-for="trophy in trophies"
        :key="trophy.id"
        class="flex items-center gap-3 p-4 bg-surface-container-low rounded-xl border border-outline-variant/15"
      >
        <span class="material-symbols-outlined text-[26px] text-tertiary-container">emoji_events</span>
        <span class="flex flex-col min-w-0">
          <strong class="text-sm text-on-surface truncate">{{ trophy.name }}</strong>
          <span class="font-data-mono text-xs text-on-surface-variant">{{ trophy.year }}</span>
        </span>
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { ClubTrophy } from '@eleven/shared-types'

defineProps<{ trophies: ClubTrophy[] }>()

const { t } = useI18n()
</script>
