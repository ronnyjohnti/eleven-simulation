<template>
  <div class="p-6 max-w-4xl mx-auto">
    <h1 class="text-2xl font-bold mb-6">{{ t('training.title') }}</h1>

    <div v-if="trainingStore.isLoading" class="flex justify-center py-12">
      <span class="animate-pulse">{{ t('common.loading') }}</span>
    </div>

    <div v-else-if="trainingStore.currentPlan" class="grid gap-6">
      <section>
        <h2 class="text-xl font-semibold mb-4">{{ t('training.focus') }}</h2>
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <button
            v-for="focus in foci"
            :key="focus"
            class="p-4 border rounded-xl text-left transition-all hover:border-blue-500"
            :class="trainingStore.currentPlan.focus === focus ? 'border-blue-600 bg-blue-50 dark:bg-blue-900/20' : 'border-gray-200 dark:border-gray-700'"
            @click="trainingStore.setFocus(focus)"
          >
            <div class="font-bold text-lg mb-1">{{ t(`training.foci.${focus}`) }}</div>
            <p class="text-sm text-gray-600 dark:text-gray-400">
              {{ t(`training.descriptions.${focus}`) }}
            </p>
          </button>
        </div>
      </section>

      <section class="p-6 border border-gray-200 dark:border-gray-700 rounded-xl bg-gray-50 dark:bg-gray-800/50">
        <h2 class="text-xl font-semibold mb-2">{{ t('training.impact') }}</h2>
        <p class="text-sm text-gray-600 dark:text-gray-400 mb-4">
          {{ t('training.impactDesc') || 'Abaixo estão as áreas que serão priorizadas nesta semana.' }}
        </p>
        
        <div class="flex flex-wrap gap-2">
          <span 
            v-for="attr in impactedAttributes" 
            :key="attr"
            class="px-3 py-1 bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 rounded-full text-sm font-medium"
          >
            + {{ t(`squad.columns.${attr}`) }}
          </span>
        </div>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useTrainingStore } from '@/stores/useTrainingStore'
import type { TrainingFocus } from '@eleven/simulation-engine'

const { t } = useI18n()
const trainingStore = useTrainingStore()

const foci: TrainingFocus[] = ['physical', 'technical', 'tactical', 'rest']

const impactedAttributes = computed(() => {
  const focus = trainingStore.currentPlan?.focus
  if (!focus) return []
  
  switch (focus) {
    case 'physical': return ['physical', 'speed']
    case 'technical': return ['technique', 'passing', 'finishing']
    case 'tactical': return ['defending', 'passing']
    case 'rest': return ['fitness']
    default: return []
  }
})

onMounted(() => {
  trainingStore.loadCurrentPlan()
})
</script>
