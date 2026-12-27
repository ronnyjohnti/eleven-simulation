<template>
  <SectionPanel :title="title" :icon="icon">
    <div class="flex items-baseline justify-between text-sm text-on-surface">
      <strong>{{ t('finances.infrastructure.level', { level }) }}</strong>
      <RouterLink v-if="link" :to="{ name: link.route }" class="text-xs text-secondary hover:underline">
        {{ link.label }}
      </RouterLink>
    </div>
    <MeterBar :value="level" :max="20" />
    <FactList :facts="facts" />
    <template v-if="cost !== null">
      <BaseButton :disabled="busy || balance < cost" @click="$emit('upgrade')">
        {{
          t('finances.infrastructure.upgrade', { level: level + 1, cost: formatCurrencyBRL(cost) })
        }}
      </BaseButton>
      <p v-if="balance < cost" class="text-xs text-on-surface-variant text-center">
        {{ t('finances.infrastructure.missing', { value: formatCurrencyBRL(cost - balance) }) }}
      </p>
    </template>
    <p v-else class="text-sm text-on-surface">{{ t('finances.infrastructure.maxLevel') }}</p>
  </SectionPanel>
</template>

<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'
import BaseButton from '@/components/base/BaseButton.vue'
import MeterBar from '@/components/app/MeterBar.vue'
import SectionPanel from '@/components/app/SectionPanel.vue'
import FactList from './FactList.vue'
import { formatCurrencyBRL } from '@/utils/formatters'

export interface FacilityLink {
  route: string
  label: string
}

defineProps<{
  title: string
  icon: string
  level: number
  facts: { label: string; value: string }[]
  /** Nothing when the facility is already at the maximum level. */
  cost: number | null
  balance: number
  busy: boolean
  link?: FacilityLink
}>()

defineEmits<{ upgrade: [] }>()

const { t } = useI18n()
</script>
