<template>
  <div class="flex flex-col gap-4">
    <div
      class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
      role="radiogroup"
      :aria-label="t('newSave.stepDatabase')"
    >
      <OptionCard
        v-for="{ definition, isBuiltIn } in databases"
        :key="definition.id"
        :data-database="definition.id"
        :icon="isBuiltIn ? 'public' : 'extension'"
        :title="definition.name"
        :selected="modelValue === definition.id"
        @click="$emit('update:modelValue', definition.id)"
      >
        <span class="block">{{ sizeOf(definition) }}</span>
        <span class="block">
          {{ isBuiltIn ? t('newSave.builtIn') : definition.description || t('newSave.imported') }}
        </span>
      </OptionCard>
    </div>
    <p class="text-sm text-on-surface-variant">
      {{ t('newSave.importHint') }}
      <RouterLink :to="{ name: 'app-settings' }" class="font-semibold text-primary hover:underline">
        {{ t('settings.title') }}
      </RouterLink>
    </p>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { RouterLink } from 'vue-router'
import type { DatabaseDefinition } from '@eleven/database-schema'
import type { CareerDatabase } from '@/services/career-databases'
import OptionCard from './OptionCard.vue'

defineProps<{ databases: CareerDatabase[]; modelValue: string }>()
defineEmits<{ 'update:modelValue': [id: string] }>()

const { t } = useI18n()

const sizeOf = ({ leagues }: DatabaseDefinition) =>
  t('newSave.databaseSize', {
    leagues: leagues.length,
    clubs: leagues.reduce((total, { clubIds }) => total + clubIds.length, 0),
  })
</script>
