<template>
  <div class="grid grid-cols-1 md:grid-cols-3 gap-4" role="radiogroup" :aria-label="t('newSave.stepCareer')">
    <OptionCard
      v-for="(mode, id) in CAREER_MODES"
      :key="id"
      :icon="mode.icon"
      :title="t(mode.label)"
      :selected="modelValue === id"
      @click="$emit('update:modelValue', id)"
    >
      {{ t(mode.description) }}
    </OptionCard>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { CAREER_MODES, type CareerMode } from '@/utils/careers'
import OptionCard from './OptionCard.vue'

defineProps<{ modelValue: CareerMode }>()
defineEmits<{ 'update:modelValue': [mode: CareerMode] }>()

const { t } = useI18n()
</script>
