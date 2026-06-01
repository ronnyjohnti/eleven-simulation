<template>
  <div class="standings-view">
    <BaseCard v-if="competition">
      <template #header>
        <div class="flex justify-between items-center">
          <h1>{{ competition.name }}</h1>
          <span class="text-sm font-normal text-[var(--text-secondary)]">
            {{ competition.seasonId }}
          </span>
        </div>
      </template>

      <BaseTable>
        <template #head>
          <tr>
            <th class="w-12 text-center">#</th>
            <th>{{ t('standings.columns.club') }}</th>
            <th class="text-center">{{ t('standings.columns.played') }}</th>
            <th class="text-center">{{ t('standings.columns.won') }}</th>
            <th class="text-center">{{ t('standings.columns.drawn') }}</th>
            <th class="text-center">{{ t('standings.columns.lost') }}</th>
            <th class="text-center">{{ t('standings.columns.goalsFor') }}</th>
            <th class="text-center">{{ t('standings.columns.goalsAgainst') }}</th>
            <th class="text-center">{{ t('standings.columns.goalDiff') }}</th>
            <th class="text-center">{{ t('standings.columns.points') }}</th>
          </tr>
        </template>
        
        <tr
          v-for="(row, index) in standings"
          :key="row.clubId"
          :class="[
            'transition-colors',
            row.clubId === saveStore.currentSave?.playerClubId ? 'bg-[var(--accent)]/10 font-bold' : 'hover:bg-[rgba(0,0,0,0.02)]'
          ]"
        >
          <td class="text-center">
            <span :class="getRowClass(index)">
              {{ index + 1 }}
            </span>
          </td>
          <td>{{ clubNames[row.clubId] || row.clubId }}</td>
          <td class="text-center">{{ row.played }}</td>
          <td class="text-center">{{ row.won }}</td>
          <td class="text-center">{{ row.drawn }}</td>
          <td class="text-center">{{ row.lost }}</td>
          <td class="text-center">{{ row.goalsFor }}</td>
          <td class="text-center">{{ row.goalsAgainst }}</td>
          <td class="text-center">{{ row.goalsFor - row.goalsAgainst }}</td>
          <td class="text-center text-[var(--accent)]">{{ row.points }}</td>
        </tr>
      </BaseTable>
    </BaseCard>

    <div v-else class="flex justify-center py-20">
      <p class="text-[var(--text-secondary)]">{{ t('common.loading') }}</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useSaveStore } from '@/stores/useSaveStore'
import type { Competition, Standing } from '@eleven/shared-types'
import competitionsRepo from "@/db/repositories/competitionsRepo";
import clubsRepo from "@/db/repositories/clubsRepo";
import BaseCard from '@/components/base/BaseCard.vue'
import BaseTable from '@/components/base/BaseTable.vue'

const { t } = useI18n()
const saveStore = useSaveStore()

const competition = ref<Competition | null>(null)
const standings = ref<Standing[]>([])
const clubNames = ref<Record<string, string>>({})

onMounted(async () => {
  const clubId = saveStore.currentSave?.playerClubId
  if (clubId) {
    const comps = await competitionsRepo.getAll()
    const currentComp = comps.find(c => c.clubIds.includes(clubId)) || comps[0]

    if (currentComp) {
      competition.value = currentComp
      standings.value = currentComp.standings || []

      const allClubs = await clubsRepo.getAll()
      const names: Record<string, string> = {}
      for (const c of allClubs) {
        names[c.id] = c.name
      }
      clubNames.value = names
    }
  }
})

function getRowClass(index: number) {
  if (!competition.value) return ''
  const rules = competition.value.rules
  
  if (index < rules.promotionSpots) return 'text-green-600 font-bold'
  if (index >= standings.value.length - rules.relegationSpots) return 'text-red-600 font-bold'
  return ''
}
</script>

<style scoped>
.standings-view {
  animation: fadeIn 0.3s ease-out;
}

@keyframes fadeIn {
  from { opacity: 0; transform: translateY(4px); }
  to { opacity: 1; transform: translateY(0); }
}
</style>
