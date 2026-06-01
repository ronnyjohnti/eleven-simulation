<template>
  <div class="squad-view">
    <BaseCard>
      <template #header>
        <div class="flex justify-between items-center">
          <h1>{{ t('squad.title') }}</h1>
          <span class="text-sm font-normal text-[var(--text-secondary)]">
            {{ players.length }} {{ t('nav.squad') }}
          </span>
        </div>
      </template>

      <div v-if="players.length === 0" class="py-12 text-center">
        <p class="text-[var(--text-secondary)]">{{ t('common.empty') }}</p>
      </div>

      <BaseTable v-else>
        <template #head>
          <tr>
            <th>{{ t('squad.columns.name') }}</th>
            <th>{{ t('squad.columns.position') }}</th>
            <th>{{ t('squad.columns.age') }}</th>
            <th>{{ t('squad.columns.fitness') }}</th>
            <th>{{ t('squad.columns.morale') }}</th>
          </tr>
        </template>
        
        <tr
          v-for="player in players"
          :key="player.id"
          class="cursor-pointer hover:bg-[rgba(0,0,0,0.02)] transition-colors"
          @click="router.push({ name: 'player', params: { id: player.id } })"
        >
          <td class="font-medium">{{ player.name }}</td>
          <td>
            <span class="px-2 py-1 rounded bg-gray-100 dark:bg-gray-800 text-xs font-bold">
              {{ player.positions[0]?.code }}
            </span>
          </td>
          <td>{{ player.age }}</td>
          <td>
            <div class="flex items-center gap-3">
              <div class="w-16 h-1.5 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                <div
                  class="h-full transition-all duration-500"
                  :style="{ width: player.fitness + '%', backgroundColor: getFitnessColor(player.fitness) }"
                />
              </div>
              <span class="text-xs w-8">{{ Math.round(player.fitness) }}%</span>
            </div>
          </td>
          <td>
            <div class="flex items-center gap-3">
              <div class="w-16 h-1.5 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                <div
                  class="h-full transition-all duration-500"
                  :style="{ width: player.morale + '%', backgroundColor: getMoraleColor(player.morale) }"
                />
              </div>
              <span class="text-xs w-8">{{ Math.round(player.morale) }}%</span>
            </div>
          </td>
        </tr>
      </BaseTable>
    </BaseCard>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useSaveStore } from '@/stores/useSaveStore'
import type { Player } from '@eleven/shared-types'
import playersRepo from "@/db/repositories/playersRepo";
import BaseCard from '@/components/base/BaseCard.vue'
import BaseTable from '@/components/base/BaseTable.vue'

const { t } = useI18n()
const router = useRouter()
const saveStore = useSaveStore()

const players = ref<Player[]>([])

onMounted(async () => {
  const clubId = saveStore.currentSave?.playerClubId
  if (clubId) {
    players.value = await playersRepo.getByClubId(clubId)
  }
})

function getMoraleColor(value: number) {
  if (value > 80) return 'var(--accent)'
  if (value > 60) return '#4caf50'
  if (value > 40) return '#ffeb3b'
  return '#f44336'
}

function getFitnessColor(value: number) {
  if (value > 90) return 'var(--accent)'
  if (value > 75) return '#4caf50'
  if (value > 50) return '#ffeb3b'
  return '#f44336'
}
</script>

<style scoped>
.squad-view {
  animation: fadeIn 0.3s ease-out;
}

@keyframes fadeIn {
  from { opacity: 0; transform: translateY(4px); }
  to { opacity: 1; transform: translateY(0); }
}
</style>
