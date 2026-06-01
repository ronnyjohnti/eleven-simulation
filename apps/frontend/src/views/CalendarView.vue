<template>
  <div class="calendar-view">
    <h1>{{ t('calendar.title') }}</h1>
    
    <div v-if="loading">
      <p>{{ t('common.loading') }}</p>
    </div>
    
    <div v-else>
      <div
        v-for="match in allMatches"
        :key="match.id"
        :class="['match-item', { 'next-match': isNextMatch(match) }]"
      >
        <span class="match-date">{{ new Date(match.date).toLocaleDateString() }}</span>
        <span class="match-round">{{ t('calendar.round', { n: match.round }) }}</span>
        
        <div class="match-teams">
          <span class="home-team">{{ getClubName(match.homeClubId) }}</span>
          <span class="match-score">
            <template v-if="match.status === 'simulated' && match.result">
              {{ match.result.homeGoals }} - {{ match.result.awayGoals }}
            </template>
            <template v-else>
              {{ t('calendar.vs') }}
            </template>
          </span>
          <span class="away-team">{{ getClubName(match.awayClubId) }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useSaveStore } from '@/stores/useSaveStore'
import type { Match } from '@eleven/shared-types'
import matchesRepo from "@/db/repositories/matchesRepo";
import clubsRepo from "@/db/repositories/clubsRepo";

const { t } = useI18n()
const saveStore = useSaveStore()

const loading = ref(true)
const allMatches = ref<Match[]>([])
const clubs = ref<Record<string, string>>({})

const nextMatchId = computed(() => {
  const upcoming = allMatches.value.filter(m => m.status === 'scheduled')
  return upcoming.length > 0 ? upcoming[0]?.id : null
})

function isNextMatch(match: Match) {
  return match.id != null && match.id === nextMatchId.value
}

function getClubName(id: string) {
  return clubs.value[id] || id
}

onMounted(async () => {
  const clubId = saveStore.currentSave?.playerClubId
  if (clubId) {
    const matches = await matchesRepo.getByClubId(clubId)
    allMatches.value = matches.sort((a: Match, b: Match) => new Date(a.date).getTime() - new Date(b.date).getTime())
    
    const clubsList = await clubsRepo.getAll()
    const clubsMap: Record<string, string> = {}
    for (const club of clubsList) {
      clubsMap[club.id] = club.shortName || club.name
    }
    clubs.value = clubsMap
  }
  loading.value = false
})
</script>

<style scoped>
.match-item {
  border: 1px solid #ccc;
  padding: 1rem;
  margin-bottom: 0.5rem;
}
.next-match {
  border-color: #007bff;
  background-color: #f0f8ff;
}
.match-teams {
  display: flex;
  justify-content: space-between;
  margin-top: 0.5rem;
  font-weight: bold;
}
</style>
