<template>
  <div class="p-6">
    <div class="flex justify-between items-center mb-6">
      <h1 class="text-2xl font-bold">{{ t('youth.title') }}</h1>
      <div class="text-sm text-gray-500 bg-gray-100 dark:bg-gray-800 px-3 py-1 rounded-full">
        {{ t('youth.academyLevel', { level: 3 }) }}
      </div>
    </div>

    <div v-if="youthStore.isLoading" class="flex justify-center py-12">
      <span class="animate-pulse">{{ t('common.loading') }}</span>
    </div>

    <div v-else-if="youthStore.youthPlayers.length === 0" class="text-center py-12">
      <p class="text-gray-500">{{ t('youth.empty') }}</p>
    </div>

    <div v-else class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      <div 
        v-for="player in youthStore.youthPlayers" 
        :key="player.id"
        class="border border-gray-200 dark:border-gray-700 rounded-xl overflow-hidden bg-white dark:bg-gray-800 shadow-sm"
      >
        <div class="p-4 border-b border-gray-100 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/50">
          <div class="flex justify-between items-start">
            <div>
              <div class="font-bold text-lg">{{ player.name }}</div>
              <div class="text-xs text-blue-600 font-medium">
                {{ player.positions.map(p => p.code).join(', ') }}
              </div>
            </div>
            <div class="text-right">
              <div class="text-lg font-bold">{{ player.age }}</div>
              <div class="text-[10px] text-gray-500 uppercase">{{ t('squad.columns.age') }}</div>
            </div>
          </div>
        </div>

        <div class="p-4">
          <div class="mb-4">
            <div class="text-xs text-gray-500 uppercase mb-1">{{ t('youth.potentialRange') }}</div>
            <div class="h-2 w-full bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden flex">
              <div 
                class="h-full bg-green-500" 
                :style="{ width: `${player.hidden.potential}%`, opacity: 0.7 }"
              ></div>
            </div>
            <div class="flex justify-between text-[10px] mt-1 font-mono text-gray-500">
              <span>{{ Math.max(0, player.hidden.potential - 15) }}</span>
              <span>{{ Math.min(100, player.hidden.potential + 5) }}</span>
            </div>
          </div>

          <div class="grid grid-cols-3 gap-2 mb-6">
            <div v-for="attr in mainAttrs" :key="attr" class="text-center p-1 bg-gray-50 dark:bg-gray-900/30 rounded">
              <div class="text-[10px] text-gray-400 uppercase">{{ t(`squad.columns.${attr}`) }}</div>
              <div class="font-bold text-sm">{{ player.attributes[attr as keyof typeof player.attributes] }}</div>
            </div>
          </div>

          <button 
            class="w-full py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition-colors text-sm"
            @click="youthStore.promotePlayer(player.id)"
          >
            {{ t('youth.promote') }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useYouthStore } from '@/stores/useYouthStore'

const { t } = useI18n()
const youthStore = useYouthStore()

const mainAttrs = ['finishing', 'passing', 'defending', 'speed', 'technique', 'physical']

onMounted(() => {
  youthStore.loadYouth()
})
</script>
