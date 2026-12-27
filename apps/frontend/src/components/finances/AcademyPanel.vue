<template>
  <FacilityPanel
    :title="t('finances.infrastructure.academy')"
    icon="school"
    :level="club.youthAcademy.level"
    :facts="facts"
    :cost="cost"
    :balance="club.finances.balance"
    :busy="busy"
    v-bind="link ? { link } : {}"
    @upgrade="$emit('upgrade')"
  />
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Club } from '@eleven/shared-types'
import {
  facilityUpkeep,
  getYouthAcademyQuality,
  getYouthAcademyUpgradeCost,
} from '@eleven/simulation-engine'
import { formatMoney } from '@/utils/money'
import FacilityPanel, { type FacilityLink } from './FacilityPanel.vue'

const props = defineProps<{ club: Club; busy: boolean; link?: FacilityLink }>()
defineEmits<{ upgrade: [] }>()

const { t } = useI18n()

const cost = computed(() => getYouthAcademyUpgradeCost(props.club))
const facts = computed(() => {
  const now = {
    label: t('finances.infrastructure.maxPotential'),
    value: String(getYouthAcademyQuality(props.club.youthAcademy.level).maxPotential),
  }
  const upkeep = {
    label: t('finances.infrastructure.upkeep'),
    value: formatMoney(facilityUpkeep(props.club).academy),
  }
  if (cost.value === null) return [now, upkeep]
  return [
    now,
    upkeep,
    {
      label: t('finances.infrastructure.nextLevel'),
      value: t('finances.infrastructure.nextLevelGain'),
    },
  ]
})
</script>
