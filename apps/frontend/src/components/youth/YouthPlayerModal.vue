<template>
  <AppModal :title="player.name" :subtitle="t('youth.details.subtitle', { age: player.age })" @close="$emit('close')">
    <AttributeBars :attributes="player.attributes" />
    <FactList :facts="facts" />
    <template #footer>
      <BaseButton variant="ghost" @click="$emit('close')">{{ t('common.close') }}</BaseButton>
      <BaseButton @click="$emit('promote')">{{ t('youth.actions.promote') }}</BaseButton>
    </template>
  </AppModal>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Player } from '@eleven/shared-types'
import { calculateAbility } from '@eleven/simulation-engine'
import AppModal from '@/components/app/AppModal.vue'
import AttributeBars from '@/components/app/AttributeBars.vue'
import BaseButton from '@/components/base/BaseButton.vue'
import FactList from '@/components/finances/FactList.vue'
import { formatMonthYear } from '@/utils/formatters'
import { primaryPosition } from '@/utils/playerPositions'
import { formatMonthlyWage } from '@/utils/gameText'
import {  } from '@/utils/money'

const props = defineProps<{ player: Player; potential: [number, number] }>()
defineEmits<{ close: []; promote: [] }>()

const { t, locale } = useI18n()

const facts = computed(() => [
  { label: t('youth.details.position'), value: primaryPosition(props.player) },
  { label: t('youth.table.ability'), value: String(Math.round(calculateAbility(props.player))) },
  { label: t('youth.table.potential'), value: props.potential.join('–') },
  {
    label: t('youth.details.foot'),
    value: t(`youth.details.feet.${props.player.dominantFoot}`),
  },
  {
    label: t('youth.details.wage'),
    value: formatMonthlyWage(props.player.salary),
  },
  {
    label: t('youth.details.contract'),
    value: formatMonthYear(props.player.contractUntil, locale.value),
  },
])
</script>
