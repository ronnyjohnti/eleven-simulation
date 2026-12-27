<template>
  <PageShell>
    <div class="page-head">
      <h1 class="page-title">{{ t('nav.competitions') }}</h1>
      <select
        v-if="allCompetitions.length > 1"
        v-model="selectedCompetitionId"
        class="comp-select"
      >
        <option v-for="c in allCompetitions" :key="c.id" :value="c.id">
          {{ c.name }}
        </option>
      </select>
    </div>

    <p v-if="loading" class="muted center">{{ t('common.loading') }}</p>
    <p v-else-if="!competition" class="empty muted">{{ t('common.empty') }}</p>
    <template v-else>
      <section class="competition-card">
        <div>
          <h2>{{ competition.name }}</h2>
          <p class="muted">
            {{ t('competitions.season', { season: competition.seasonId }) }}
            <span v-if="competition.championId">
              • {{ t('competitions.champion', { club: clubName(competition.championId) }) }}
            </span>
          </p>
        </div>
        <div class="progress">
          <strong>{{ playedMatches }} / {{ totalMatches }}</strong>
          <span class="muted">{{ t('competitions.matchesPlayed') }}</span>
        </div>
        <RouterLink :to="{ name: 'calendar' }">{{ t('competitions.viewCalendar') }}</RouterLink>
      </section>

      <section class="section">
        <header class="section-heading">
          <h2>
            {{ competition.type === 'cup' ? `Mata-mata — Fase ${displayRound ?? 1}` : t('competitions.currentRound') }}
          </h2>
          <RouterLink v-if="competition.type === 'league'" :to="{ name: 'standings' }">
            {{ t('standings.title') }}
          </RouterLink>
        </header>
        <p v-if="!displayRound" class="empty muted">{{ t('competitions.seasonComplete') }}</p>
        <div v-else class="fixture-list">
          <div v-for="match in currentRoundMatches" :key="match.id" class="fixture">
            <span class="club">{{ clubName(match.homeClubId) }}</span>
            <strong v-if="match.result" class="score">
              {{ match.result.homeGoals }} — {{ match.result.awayGoals }}
              <small v-if="match.result.penalties" class="pens">
                {{ t('match.penaltyScore', match.result.penalties) }}
              </small>
            </strong>
            <span v-else class="vs">{{ t('calendar.vs') }}</span>
            <span class="club away">{{ clubName(match.awayClubId) }}</span>
            <span class="date">{{ formatDate(match.date) }}</span>
          </div>
        </div>
      </section>
    </template>
  </PageShell>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { Competition, Match } from '@eleven/shared-types'
import { useSaveStore } from '@/stores/useSaveStore'
import competitionsRepo from '@/db/repositories/competitionsRepo'
import matchesRepo from '@/db/repositories/matchesRepo'
import clubsRepo from '@/db/repositories/clubsRepo'
import PageShell from '@/components/base/PageShell.vue'

const { t, d } = useI18n()
const saveStore = useSaveStore()
const loading = ref(true)
const allCompetitions = ref<Competition[]>([])
const selectedCompetitionId = ref('')
const allMatchesRef = ref<Match[]>([])
const clubNames = ref<Record<string, string>>({})

const competition = computed(
  () => allCompetitions.value.find((c) => c.id === selectedCompetitionId.value) ?? null,
)
const matches = computed(() =>
  competition.value
    ? allMatchesRef.value.filter((match) => match.competitionId === competition.value?.id)
    : [],
)

const totalMatches = computed(() => matches.value.length)
const playedMatches = computed(() => matches.value.filter((match) => match.result).length)
const currentRound = computed(() => {
  const scheduled = matches.value
    .filter((match) => match.status === 'scheduled')
    .sort((a, b) => Date.parse(a.date) - Date.parse(b.date))
  return scheduled[0]?.round
})
const displayRound = computed(() => {
  if (currentRound.value !== undefined) return currentRound.value
  const rounds = matches.value.map((m) => m.round)
  return rounds.length > 0 ? Math.max(...rounds) : undefined
})
const currentRoundMatches = computed(() =>
  matches.value
    .filter((match) => match.round === displayRound.value)
    .sort((a, b) => Date.parse(a.date) - Date.parse(b.date)),
)

function clubName(id: string): string {
  return clubNames.value[id] ?? id
}

function formatDate(value: string): string {
  return d(new Date(value), 'short')
}

async function loadCompetition() {
  loading.value = true
  try {
    const [competitions, allMatches, clubs] = await Promise.all([
      competitionsRepo.getCurrentSeason(),
      matchesRepo.getAll(),
      clubsRepo.getAll(),
    ])
    allCompetitions.value = competitions
    allMatchesRef.value = allMatches
    const clubId = saveStore.currentSave?.playerClubId
    if (!selectedCompetitionId.value || !competitions.some((c) => c.id === selectedCompetitionId.value)) {
      const defaultComp =
        competitions.find((item) => item.type === 'league' && clubId && item.clubIds.includes(clubId)) ??
        competitions[0]
      selectedCompetitionId.value = defaultComp?.id ?? ''
    }
    clubNames.value = Object.fromEntries(
      clubs.map((club) => [club.id, club.shortName || club.name]),
    )
  } finally {
    loading.value = false
  }
}

onMounted(loadCompetition)
watch(() => saveStore.currentSave?.currentDate, loadCompetition)
</script>

<style scoped>
.page-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--spacing-sm);
  margin-bottom: var(--spacing-sm);
}
.comp-select {
  padding: 6px 10px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-control);
  background: var(--color-surface);
  color: var(--color-text);
  font-size: 13px;
}
.pens {
  display: block;
  font-size: 10px;
  color: var(--color-text-secondary);
}
.page-title {
  margin: 0;
  color: var(--color-text);
  font-family: var(--font-display);
  font-size: 22px;
  font-weight: 500;
}
.competition-card,
.section {
  padding: var(--spacing-md);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
}
.competition-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--spacing-md);
}
h2,
p {
  margin-top: 0;
}
.competition-card h2,
.section-heading h2 {
  margin-bottom: 4px;
  font-size: 16px;
}
.muted {
  color: var(--color-text-secondary);
  font-size: 12px;
}
.progress {
  display: grid;
  gap: 4px;
  text-align: center;
}
.section {
  margin-top: var(--spacing-sm);
}
.section-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: var(--spacing-sm);
}
.fixture-list {
  display: grid;
}
.fixture {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 64px minmax(0, 1fr) 110px;
  align-items: center;
  gap: var(--spacing-sm);
  padding: 10px 0;
  border-bottom: 1px solid var(--color-border);
  color: var(--color-text);
  font-size: 13px;
}
.fixture:last-child {
  border-bottom: 0;
}
.club.away {
  text-align: right;
}
.score,
.vs,
.date {
  text-align: center;
  font-family: var(--font-mono);
}
.vs,
.date {
  color: var(--color-text-secondary);
  font-size: 11px;
}
.empty,
.center {
  padding: 24px;
  text-align: center;
}
@media (max-width: 700px) {
  .competition-card {
    flex-wrap: wrap;
  }
  .fixture {
    grid-template-columns: minmax(0, 1fr) 56px minmax(0, 1fr);
  }
  .date {
    grid-column: 1 / -1;
  }
}
</style>
