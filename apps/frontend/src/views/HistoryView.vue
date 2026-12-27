<template>
  <PageShell>
    <div class="head">
      <h1 class="page-title">{{ t('nav.history') }}</h1>
      <BaseButton
        v-if="calendarStore.isSeasonFinished"
        variant="accent"
        radius="control"
        :disabled="calendarStore.isAdvancing"
        @click="finishSeason"
      >
        {{ t('calendar.finishSeason') }}
      </BaseButton>
    </div>

    <div v-if="careerStats.seasonsCount > 0 || jobOffers.length > 0" class="career-summary">
      <div class="stat">
        <span class="label">{{ t('history.seasons') }}</span>
        <strong>{{ careerStats.seasonsCount }}</strong>
      </div>
      <div class="stat">
        <span class="label">{{ t('history.titles') }}</span>
        <strong>{{ careerStats.titles }}</strong>
      </div>
      <div class="stat">
        <span class="label">{{ t('history.coachReputation') }}</span>
        <strong>{{ careerStats.reputation }}</strong>
      </div>
    </div>

    <section v-if="managerTrophies.length > 0" class="season-card">
      <header class="season-head">
        <h2>🏆 {{ t('history.trophyGallery', { count: managerTrophies.length }) }}</h2>
      </header>
      <div class="trophies-grid">
        <div v-for="trophy in managerTrophies" :key="trophy.id" class="trophy-item">
          <span class="trophy-badge">🏆</span>
          <div>
            <strong>{{ trophy.name }}</strong>
            <p class="muted">{{ t('history.championIn', { year: trophy.year }) }}</p>
          </div>
        </div>
      </div>
    </section>

    <section v-if="jobOffers.length > 0" class="season-card">
      <header class="season-head">
        <h2>{{ t('history.jobOffers') }}</h2>
      </header>
      <div class="offers-grid">
        <div v-for="offer in jobOffers" :key="offer.clubId" class="offer-row">
          <div>
            <strong>{{ offer.clubName }}</strong>
            <p class="muted">{{ t('history.reputation', { value: offer.reputation }) }} • {{ translate(offer.reason) }}</p>
          </div>
          <BaseButton
            variant="primary"
            radius="control"
            :disabled="switchingClub"
            @click="acceptJobOffer(offer.clubId)"
          >
            {{ t('history.takeOver') }}
          </BaseButton>
        </div>
      </div>
      <p v-if="careerFeedback" class="muted">{{ careerFeedback }}</p>
    </section>

    <div v-if="seasons.length === 0" class="empty">
      <p class="muted">{{ t('common.empty') }}</p>
    </div>

    <div v-else class="season-list">
      <article v-for="season in seasons" :key="`${season.seasonId}_${season.year}`" class="season-card">
        <header class="season-head">
          <h2>{{ season.year }}</h2>
          <BasePill>{{ clubName(season.summary.championId) }}</BasePill>
        </header>
        <div class="season-grid">
          <div class="stat">
            <span class="label">{{ t('history.firstPlace') }}</span>
            <strong>{{ clubName(season.summary.championId) }}</strong>
          </div>
          <div v-if="season.summary.topScorerId" class="stat">
            <span class="label">{{ t('calendar.topScorer') }}</span>
            <strong>{{ playerName(season.summary.topScorerId) }}</strong>
          </div>
          <div v-if="season.summary.topAssistsId" class="stat">
            <span class="label">{{ t('history.topAssists') }}</span>
            <strong>{{ playerName(season.summary.topAssistsId) }}</strong>
          </div>
          <div v-if="season.summary.mvpId" class="stat">
            <span class="label">{{ t('history.mvp') }}</span>
            <strong>{{ playerName(season.summary.mvpId) }}</strong>
          </div>
        </div>
        <p v-if="season.summary.relegatedIds.length > 0" class="muted">
          {{
            t('history.relegated', { clubs: season.summary.relegatedIds.map(clubName).join(', ') })
          }}
        </p>
      </article>
    </div>
  </PageShell>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Club } from '@eleven/shared-types'
import {
  generateManagerJobOffers,
  hashSeed,
  type ManagerJobOffer,
} from '@eleven/simulation-engine'
import { useSaveStore } from '@/stores/useSaveStore'
import { useCalendarStore } from '@/stores/useCalendarStore'
import clubsRepo from '@/db/repositories/clubsRepo'
import playersRepo from '@/db/repositories/playersRepo'
import savesRepo from '@/db/applicationRepos/savesRepo'
import { translate } from '@/utils/gameText'
import PageShell from '@/components/base/PageShell.vue'
import BaseButton from '@/components/base/BaseButton.vue'
import BasePill from '@/components/base/BasePill.vue'

const { t } = useI18n()
const saveStore = useSaveStore()
const calendarStore = useCalendarStore()
const clubNames = ref(new Map<string, string>())
const playerNames = ref(new Map<string, string>())
const allClubs = ref<Club[]>([])
const switchingClub = ref(false)
const careerFeedback = ref('')

const seasons = computed(() => [...(saveStore.currentSave?.seasons ?? [])].reverse())
const managerTrophies = computed(() => {
  const clubId = saveStore.currentSave?.playerClubId
  const club = allClubs.value.find((c) => c.id === clubId)
  return club?.trophies ?? []
})
const careerStats = computed(() => {
  const clubId = saveStore.currentSave?.playerClubId ?? ''
  const titles = seasons.value.filter((s) => s.summary.championId === clubId).length
  const baseRep = saveStore.playerClub?.reputation ?? 65
  const reputation = Math.min(99, baseRep + titles * 3)
  return {
    seasonsCount: seasons.value.length,
    titles,
    reputation,
  }
})
const jobOffers = computed<ManagerJobOffer[]>(() => {
  const save = saveStore.currentSave
  if (!save || allClubs.value.length === 0) return []
  const seed = hashSeed(`${save.id}:${save.currentDate}:jobs`)
  return generateManagerJobOffers(
    save.playerClubId,
    careerStats.value.reputation,
    allClubs.value,
    seed,
  )
})

function clubName(id: string): string {
  return clubNames.value.get(id) ?? id
}

function playerName(id: string): string {
  return playerNames.value.get(id) ?? id
}

async function finishSeason() {
  await calendarStore.advanceToNextSeason()
}

async function acceptJobOffer(clubId: string) {
  const save = saveStore.currentSave
  if (!save) return
  switchingClub.value = true
  careerFeedback.value = ''
  try {
    await savesRepo.update(save.id, {
      playerClubId: clubId,
      updatedAt: new Date().toISOString(),
    })
    await saveStore.loadSave(save.id)
    await calendarStore.loadMatches()
    careerFeedback.value = t('history.tookOver', { club: clubName(clubId) })
  } finally {
    switchingClub.value = false
  }
}

onMounted(async () => {
  const [clubs, players] = await Promise.all([clubsRepo.getAll(), playersRepo.getAll()])
  allClubs.value = clubs
  clubNames.value = new Map(clubs.map((c) => [c.id, c.name]))
  playerNames.value = new Map(players.map((p) => [p.id, p.name]))
})
</script>

<style scoped>
.head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--spacing-sm);
}
.career-summary {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--spacing-sm);
}
.offers-grid {
  display: grid;
  gap: 8px;
}
.offer-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  padding: 8px 0;
  border-bottom: 1px solid var(--color-border);
}
.page-title {
  font-family: var(--font-display);
  font-size: 22px;
  font-weight: 500;
  color: var(--color-text);
  margin: 0;
}
.empty {
  padding: var(--spacing-lg);
  text-align: center;
}
.muted {
  margin: 0;
  color: var(--color-text-secondary);
  font-size: 12px;
}
.trophies-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: var(--spacing-sm);
  margin-top: 12px;
}
.trophy-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 14px;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-control);
}
.trophy-badge {
  font-size: 24px;
}
.trophy-item strong {
  font-size: 13px;
  color: var(--color-text);
}
.season-list {
  display: grid;
  gap: var(--spacing-sm);
}
.season-card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  box-shadow: var(--shadow-card);
  padding: var(--spacing-md);
  display: grid;
  gap: 12px;
}
.season-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.season-head h2 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 18px;
}
.season-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: 10px;
}
.stat {
  display: grid;
  gap: 2px;
}
.label {
  font-family: var(--font-mono);
  font-size: 10px;
  text-transform: uppercase;
  color: var(--color-text-secondary);
}
</style>
