<template>
  <SectionPanel :title="summary.club.name" icon="shield">
    <div class="flex items-center gap-4">
      <ClubCrest :club="summary.club" :club-id="summary.club.id" :size="64" />
      <p class="text-sm text-on-surface-variant">{{ leagueName }}</p>
    </div>
    <FactList :facts="facts" />
    <label class="flex flex-col gap-1.5 text-xs text-on-surface-variant">
      {{ t('newSave.careerName') }}
      <input
        :value="name"
        type="text"
        maxlength="40"
        :placeholder="summary.club.name"
        class="w-full bg-surface-container border border-outline-variant rounded-lg px-3 py-2 text-sm text-on-surface placeholder:text-outline focus:outline-none focus:border-primary"
        @input="$emit('update:name', ($event.target as HTMLInputElement).value)"
      />
    </label>
    <slot />
  </SectionPanel>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { currencyOfCountry } from '@eleven/simulation-engine'
import ClubCrest from '@/components/app/ClubCrest.vue'
import SectionPanel from '@/components/app/SectionPanel.vue'
import FactList from '@/components/finances/FactList.vue'
import type { CareerClubSummary } from '@/services/career-databases'
import { formatMoney } from '@/utils/money'

const props = defineProps<{ summary: CareerClubSummary; leagueName: string; name: string }>()
defineEmits<{ 'update:name': [name: string] }>()

const { t, n } = useI18n()

const facts = computed(() => {
  const { club, squadSize, startersRating } = props.summary
  return [
    { label: t('newSave.preview.reputation'), value: `${Math.round(club.reputation)}/100` },
    { label: t('newSave.preview.starters'), value: String(startersRating ?? '—') },
    { label: t('newSave.preview.squad'), value: String(squadSize) },
    {
      label: t('newSave.preview.budget'),
      value: formatMoney(club.finances.transferBudget, currencyOfCountry(club.countryCode)),
    },
    { label: t('newSave.preview.stadium'), value: club.stadium.name },
    { label: t('newSave.preview.capacity'), value: n(club.stadium.capacity) },
    {
      label: t('newSave.preview.profile'),
      value: t(`newSave.preview.profiles.${club.aiProfile.type}`),
    },
  ]
})
</script>
