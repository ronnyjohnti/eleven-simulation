<template>
  <SectionPanel :title="t('player.development.title')" icon="trending_up">
    <p class="text-sm text-on-surface font-semibold">
      {{ t(`player.development.reasons.${forecast.reason}`) }}
    </p>
    <FactList :facts="facts" />
  </SectionPanel>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Club, Player } from '@eleven/shared-types'
import { forecastDevelopment, getRetirementChance } from '@eleven/simulation-engine'
import SectionPanel from '@/components/app/SectionPanel.vue'
import FactList from '@/components/finances/FactList.vue'
import { formatEffect } from '@/utils/formatters'

const props = defineProps<{ player: Player; club: Club }>()

const { t, locale } = useI18n()

const forecast = computed(() => forecastDevelopment(props.player, props.club))

const roomLevel = computed(() => {
  const { room } = forecast.value.factors
  return room >= 12 ? 'large' : room >= 5 ? 'medium' : room >= 1 ? 'small' : 'none'
})
const ageLevel = computed(() => {
  const { age } = forecast.value.factors
  return age >= 0.2 ? 'fast' : age > 0 ? 'slow' : 'late'
})
const retirement = computed(() => {
  const chance = getRetirementChance(props.player)
  if (chance === 0) return []
  const level = chance >= 0.5 ? 'likely' : chance >= 0.15 ? 'possible' : 'unlikely'
  return [
    {
      label: t('player.development.retirement'),
      value: t(`player.development.retirements.${level}`),
    },
  ]
})
const facts = computed(() => {
  const { club, facilities, playing, form, fitness } = forecast.value.factors
  const effect = (factor: number) => formatEffect(factor, locale.value)
  return [
    {
      label: t('player.development.potential'),
      value: t(`player.development.room.${roomLevel.value}`),
    },
    { label: t('player.development.age'), value: t(`player.development.ages.${ageLevel.value}`) },
    { label: t('player.development.club'), value: effect(club * facilities) },
    { label: t('player.development.playing'), value: effect(playing) },
    { label: t('player.development.form'), value: effect(form) },
    { label: t('player.development.fitness'), value: effect(fitness) },
    ...retirement.value,
  ]
})
</script>
