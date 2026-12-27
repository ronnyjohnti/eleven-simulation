<template>
  <div class="flex items-stretch gap-2 overflow-x-auto pb-1">
    <button
      v-for="item in competitions"
      :key="item.id"
      type="button"
      :aria-pressed="item.id === selectedId"
      class="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-label-md whitespace-nowrap transition-colors cursor-pointer border"
      :class="
        item.id === selectedId
          ? 'bg-primary text-on-primary border-primary'
          : 'bg-surface-container-low text-on-surface border-outline-variant/15 hover:bg-surface-container-high'
      "
      @click="$emit('select', item)"
    >
      <CountryFlag v-if="item.country" :country="item.country" size="small" />
      {{ item.name }}
      <span
        v-if="item.clubIds.includes(ownClubId)"
        class="material-symbols-outlined text-[14px]"
        :title="t('competitions.ownCompetition')"
      >
        star
      </span>
    </button>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { Competition } from '@eleven/shared-types'
import CountryFlag from '@/components/app/CountryFlag.vue'

defineProps<{ competitions: Competition[]; selectedId: string; ownClubId: string }>()
defineEmits<{ select: [competition: Competition] }>()

const { t } = useI18n()
</script>
