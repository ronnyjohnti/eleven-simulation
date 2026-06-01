<template>
  <div
    v-if="!loading && match"
    class="match-view"
  >
    <!-- Scoreboard -->
    <div class="scoreboard">
      <div class="team home-team">
        <h2>{{ homeClubName }}</h2>
      </div>
      <div class="score">
        <span class="goals">{{ currentHomeGoals }}</span>
        <span class="divider">-</span>
        <span class="goals">{{ currentAwayGoals }}</span>
      </div>
      <div class="team away-team">
        <h2>{{ awayClubName }}</h2>
      </div>
    </div>
    
    <div class="match-content">
      <!-- Events Feed (T-058) -->
      <div class="events-feed">
        <h3>Eventos</h3>
        <div
          ref="feedContainer"
          class="feed-container"
        >
          <div 
            v-for="(event, index) in displayedEvents" 
            :key="index" 
            class="event-item" 
            :class="'event-' + event.type"
          >
            <span class="minute">{{ event.minute }}'</span>
            <span class="icon">{{ getEventIcon(event.type) }}</span>
            <span class="description">{{ getEventText(event) }}</span>
          </div>
        </div>
        <div
          v-if="!matchFinished"
          class="actions"
        >
          <button @click="skipToSummary">
            {{ t('common.finish') }} (Pular)
          </button>
        </div>
      </div>

      <!-- Stats Panel (T-059) -->
      <div class="stats-panel">
        <h3>Estatísticas</h3>
        
        <div class="stat-row">
          <span>{{ currentStats.homePossession || 50 }}%</span>
          <label>Posse de Bola</label>
          <span>{{ currentStats.awayPossession || 50 }}%</span>
        </div>
        <!-- Posse bar -->
        <div class="stat-bar">
          <div
            class="bar-home"
            :style="{ width: (currentStats.homePossession || 50) + '%' }"
          />
          <div
            class="bar-away"
            :style="{ width: (currentStats.awayPossession || 50) + '%' }"
          />
        </div>

        <div class="stat-row">
          <span>{{ currentStats.homeShots }}</span>
          <label>Finalizações</label>
          <span>{{ currentStats.awayShots }}</span>
        </div>
        
        <div class="stat-row">
          <span>{{ currentStats.homeShotsOnTarget }}</span>
          <label>No Alvo</label>
          <span>{{ currentStats.awayShotsOnTarget }}</span>
        </div>
        
        <div class="stat-row">
          <span>{{ currentStats.homexG.toFixed(2) }}</span>
          <label>xG</label>
          <span>{{ currentStats.awayxG.toFixed(2) }}</span>
        </div>

        <div class="stat-row">
          <span>{{ currentStats.homeFouls }}</span>
          <label>Faltas</label>
          <span>{{ currentStats.awayFouls }}</span>
        </div>
        
        <div class="stat-row">
          <span>{{ currentStats.homeYellowCards }}</span>
          <label>Cartões Amarelos</label>
          <span>{{ currentStats.awayYellowCards }}</span>
        </div>
        
        <div class="stat-row">
          <span>{{ currentStats.homeRedCards }}</span>
          <label>Cartões Vermelhos</label>
          <span>{{ currentStats.awayRedCards }}</span>
        </div>
      </div>
    </div>

    <!-- Tactical Highlights (T-060) -->
    <div
      v-if="matchFinished && highlights.length > 0"
      class="tactical-highlights"
    >
      <h3>Destaques Táticos</h3>
      <div class="highlights-grid">
        <div
          v-for="(hl, i) in highlights"
          :key="i"
          class="highlight-card"
        >
          <div class="hl-icon">
            💡
          </div>
          <div class="hl-text">
            {{ getEventText(hl) }}
          </div>
        </div>
      </div>
    </div>
  </div>
  
  <div
    v-else
    class="loading-state"
  >
    {{ t('common.loading') }}
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted, computed } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { Match, MatchEvent, MatchStats } from '@eleven/shared-types'
import matchesRepo from "@/db/repositories/matchesRepo";
import clubsRepo from "@/db/repositories/clubsRepo";

const { t } = useI18n()
const route = useRoute()

const loading = ref(true)
const match = ref<Match | null>(null)
const homeClubName = ref('')
const awayClubName = ref('')

const allEvents = ref<MatchEvent[]>([])
const displayedEvents = ref<MatchEvent[]>([])
const matchFinished = ref(false)

const currentHomeGoals = ref(0)
const currentAwayGoals = ref(0)

const highlights = computed(() => {
  return allEvents.value.filter(e => e.type === 'tactic_highlight')
})

const currentStats = ref<MatchStats>({
  homePossession: 50, awayPossession: 50,
  homeShots: 0, awayShots: 0,
  homeShotsOnTarget: 0, awayShotsOnTarget: 0,
  homeFouls: 0, awayFouls: 0,
  homeYellowCards: 0, awayYellowCards: 0,
  homeRedCards: 0, awayRedCards: 0,
  homexG: 0, awayxG: 0,
})

let eventTimer: number | undefined
let currentMinute = 0

onMounted(async () => {
  const matchId = route.params.id as string
  if (matchId) {
    const m = await matchesRepo.getById(matchId)
    if (m) {
      match.value = m
      
      const homeC = await clubsRepo.getById(m.homeClubId)
      const awayC = await clubsRepo.getById(m.awayClubId)
      homeClubName.value = homeC?.shortName || homeC?.name || m.homeClubId
      awayClubName.value = awayC?.shortName || awayC?.name || m.awayClubId
      
      allEvents.value = m.events.sort((a, b) => a.minute - b.minute)
      
      startNarration()
    }
  }
  loading.value = false
})

onUnmounted(() => {
  if (eventTimer) clearInterval(eventTimer)
})

function startNarration() {
  eventTimer = window.setInterval(() => {
    currentMinute++
    
    const minEvents = allEvents.value.filter(e => e.minute === currentMinute && e.type !== 'tactic_highlight')
    if (minEvents.length > 0) {
      displayedEvents.value.push(...minEvents)
      
      minEvents.forEach(e => {
        if (e.type === 'goal') {
          if (e.clubId === match.value?.homeClubId) currentHomeGoals.value++
          else currentAwayGoals.value++
        }
      })
    }
    
    updateProportionalStats(currentMinute)
    
    if (currentMinute >= 90) {
      finishNarration()
    }
  }, 100)
}

function updateProportionalStats(minute: number) {
  if (!match.value) return
  const finalStats = match.value.stats
  if (!finalStats) return
  const factor = Math.min(minute / 90, 1)
  
  currentStats.value.homePossession = finalStats.homePossession || 50
  currentStats.value.awayPossession = finalStats.awayPossession || 50
  
  currentStats.value.homeShots = Math.floor(finalStats.homeShots * factor)
  currentStats.value.awayShots = Math.floor(finalStats.awayShots * factor)
  currentStats.value.homeShotsOnTarget = Math.floor(finalStats.homeShotsOnTarget * factor)
  currentStats.value.awayShotsOnTarget = Math.floor(finalStats.awayShotsOnTarget * factor)
  currentStats.value.homeFouls = Math.floor(finalStats.homeFouls * factor)
  currentStats.value.awayFouls = Math.floor(finalStats.awayFouls * factor)
  currentStats.value.homeYellowCards = Math.floor(finalStats.homeYellowCards * factor)
  currentStats.value.awayYellowCards = Math.floor(finalStats.awayYellowCards * factor)
  currentStats.value.homeRedCards = Math.floor(finalStats.homeRedCards * factor)
  currentStats.value.awayRedCards = Math.floor(finalStats.awayRedCards * factor)
  currentStats.value.homexG = finalStats.homexG * factor
  currentStats.value.awayxG = finalStats.awayxG * factor
}

function skipToSummary() {
  finishNarration()
}

function finishNarration() {
  if (eventTimer) clearInterval(eventTimer)
  matchFinished.value = true
  displayedEvents.value = allEvents.value.filter(e => e.type !== 'tactic_highlight')
  currentMinute = 90
  
  if (match.value?.result) {
    currentHomeGoals.value = match.value.result.homeGoals
    currentAwayGoals.value = match.value.result.awayGoals
  }
  
  if (match.value && match.value.stats) {
    currentStats.value = { ...match.value.stats }
  }
}

function getEventIcon(type: string) {
  const icons: Record<string, string> = {
    goal: '⚽',
    yellow_card: '🟨',
    red_card: '🟥',
    substitution: '🔄',
    injury: '🤕',
    tactic_highlight: '💡',
  }
  return icons[type] || '📌'
}

function getEventText(event: MatchEvent) {
  return event.description
}
</script>

<style scoped>
.match-view {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}
.scoreboard {
  display: flex;
  justify-content: center;
  align-items: center;
  background: #f8f9fa;
  padding: 1.5rem;
  border-radius: 8px;
  box-shadow: 0 2px 4px rgba(0,0,0,0.05);
}
.team {
  flex: 1;
  text-align: center;
}
.score {
  font-size: 2.5rem;
  font-weight: bold;
  padding: 0 2rem;
  display: flex;
  gap: 1rem;
}
.match-content {
  display: grid;
  grid-template-columns: 1fr 300px;
  gap: 1.5rem;
}
.events-feed {
  background: white;
  border: 1px solid #e9ecef;
  border-radius: 8px;
  padding: 1rem;
  display: flex;
  flex-direction: column;
  max-height: 500px;
}
.feed-container {
  flex: 1;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  margin-bottom: 1rem;
}
.event-item {
  display: flex;
  gap: 0.5rem;
  align-items: center;
  padding: 0.5rem;
  border-bottom: 1px solid #f1f3f5;
}
.minute {
  font-weight: bold;
  color: #495057;
  width: 30px;
}
.icon {
  font-size: 1.2rem;
}
.stats-panel {
  background: white;
  border: 1px solid #e9ecef;
  border-radius: 8px;
  padding: 1rem;
}
.stat-row {
  display: flex;
  justify-content: space-between;
  margin-top: 0.75rem;
  font-size: 0.9rem;
}
.stat-row label {
  color: #6c757d;
  font-weight: 500;
}
.stat-bar {
  display: flex;
  height: 6px;
  background: #e9ecef;
  margin-top: 0.25rem;
  border-radius: 3px;
  overflow: hidden;
}
.bar-home {
  background: #007bff;
}
.bar-away {
  background: #dc3545;
}
.tactical-highlights {
  background: #e3f2fd;
  border: 1px solid #b6effb;
  border-radius: 8px;
  padding: 1.5rem;
}
.highlights-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
  gap: 1rem;
  margin-top: 1rem;
}
.highlight-card {
  display: flex;
  gap: 0.75rem;
  align-items: center;
  background: white;
  padding: 1rem;
  border-radius: 6px;
  box-shadow: 0 1px 3px rgba(0,0,0,0.05);
}
.hl-icon {
  font-size: 1.5rem;
}
</style>
