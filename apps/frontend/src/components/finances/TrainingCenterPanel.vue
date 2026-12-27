<template>
  <FacilityPanel
    :title="t('finances.infrastructure.trainingCenter')"
    icon="fitness_center"
    :level="level"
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
  getTrainingCenterLevel,
  getTrainingCenterUpgradeCost,
  trainingCenterFactor,
} from '@eleven/simulation-engine'
import FacilityPanel, { type FacilityLink } from './FacilityPanel.vue'
import { formatEffect } from '@/utils/formatters'

const props = defineProps<{ club: Club; busy: boolean; link?: FacilityLink }>()
defineEmits<{ upgrade: [] }>()

const { t, locale } = useI18n()

const level = computed(() => getTrainingCenterLevel(props.club))
const cost = computed(() => getTrainingCenterUpgradeCost(props.club))
const facts = computed(() => {
  const effect = (at: number) => formatEffect(trainingCenterFactor(at), locale.value)
  const now = {
    label: t('finances.infrastructure.developmentEffect'),
    value: effect(level.value),
  }
  if (cost.value === null) return [now]
  return [now, { label: t('finances.infrastructure.nextLevel'), value: effect(level.value + 1) }]
})
</script>
