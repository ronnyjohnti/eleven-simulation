<template>
  <div class="p-6">
    <div class="flex justify-between items-center mb-6">
      <h1 class="text-2xl font-bold">{{ t('scout.title') }}</h1>
      <button class="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors">
        {{ t('scout.newReport') }}
      </button>
    </div>

    <div v-if="scoutStore.isLoading" class="flex justify-center py-12">
      <span class="animate-pulse">{{ t('common.loading') }}</span>
    </div>

    <div v-else-if="scoutStore.reports.length === 0" class="text-center py-12 border-2 border-dashed border-gray-200 dark:border-gray-700 rounded-xl">
      <p class="text-gray-500">{{ t('common.empty') }}</p>
    </div>

    <div v-else class="grid gap-4">
      <div 
        v-for="report in scoutStore.reports" 
        :key="report.playerId"
        class="p-4 border border-gray-200 dark:border-gray-700 rounded-xl hover:shadow-md transition-all bg-white dark:bg-gray-800"
      >
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-4">
            <div class="w-12 h-12 bg-gray-100 dark:bg-gray-700 rounded-full flex items-center justify-center font-bold text-gray-400">
              {{ report.player?.name.charAt(0) }}
            </div>
            <div>
              <div class="font-bold text-lg">{{ report.player?.name }}</div>
              <div class="text-sm text-gray-500">
                {{ report.player?.positions.map(p => p.code).join(', ') }} • {{ report.player?.age }} {{ t('squad.columns.age') }}
              </div>
            </div>
          </div>

          <div class="flex gap-8 text-center">
            <div>
              <div class="text-xs text-gray-500 uppercase">{{ t('scout.ability') }}</div>
              <div class="font-mono text-xl font-bold text-blue-600">
                {{ report.overallEstimate[0] }}-{{ report.overallEstimate[1] }}
              </div>
            </div>
            <div>
              <div class="text-xs text-gray-500 uppercase">{{ t('scout.potential') }}</div>
              <div class="font-mono text-xl font-bold text-green-600">??</div>
            </div>
          </div>

          <div>
            <button class="text-blue-600 hover:underline">{{ t('common.edit') }}</button>
          </div>
        </div>

        <div class="mt-4 pt-4 border-t border-gray-100 dark:border-gray-700 grid grid-cols-4 md:grid-cols-7 gap-2">
          <div v-for="(val, attr) in report.knownAttributes" :key="attr" class="text-center">
            <div class="text-[10px] text-gray-500 uppercase">{{ t(`squad.columns.${attr}`) }}</div>
            <div class="font-bold" :class="getAttrColor(val)">{{ val }}</div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useScoutStore } from '@/stores/useScoutStore'

const { t } = useI18n()
const scoutStore = useScoutStore()

function getAttrColor(val: number) {
  if (val >= 80) return 'text-green-600'
  if (val >= 70) return 'text-green-500'
  if (val >= 50) return 'text-yellow-600'
  return 'text-gray-600'
}

onMounted(() => {
  scoutStore.loadReports()
})
</script>
