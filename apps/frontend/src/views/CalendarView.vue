<template>
  <PageShell>
    <h1 class="page-title">{{ t('calendar.title') }}</h1>
    <p v-if="competition" class="competition-name">{{ competition.name }}</p>

    <div v-if="loading" class="muted center">{{ t('common.loading') }}</div>
    <div v-else-if="rounds.length === 0" class="empty muted">{{ t('common.empty') }}</div>
    <template v-else>
      <label class="round-picker">
        <span>{{ t('competitions.selectRound') }}</span>
        <select :value="activeRound" @change="setRound">
          <option v-for="round in rounds" :key="round.number" :value="round.number">
            {{ t('calendar.round', { n: round.number }) }}
          </option>
        </select>
      </label>

      <section class="fixture-list">
        <component
          :is="match.status !== 'scheduled' ? RouterLink : 'article'"
          v-for="match in roundMatches"
          :key="match.id"
          class="fixture"
          :class="{ next: match.id === nextMatchId }"
          :to="
            match.status !== 'scheduled' ? { name: 'match', params: { id: match.id } } : undefined
          "
        >
          <span class="date">{{ formatDate(match.date) }}</span>
          <span class="team home">{{ clubName(match.homeClubId) }}</span>
          <strong v-if="match.result" class="score">
            {{ match.result.homeGoals }} — {{ match.result.awayGoals }}
          </strong>
          <span v-else class="vs">{{
            match.status === 'live' ? 'AO VIVO' : t('calendar.vs')
          }}</span>
          <span class="team">{{ clubName(match.awayClubId) }}</span>
        </component>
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
const competition = ref<Competition | null>(null)
const matches = ref<Match[]>([])
const clubNames = ref<Record<string, string>>({})
const selectedRound = ref<number | null>(null)

const rounds = computed(() => competition.value?.rounds ?? [])
const firstScheduledRound = computed(() => {
  const upcoming = matches.value
    .filter((match) => match.status === 'scheduled' || match.status === 'live')
    .sort((a, b) => Date.parse(a.date) - Date.parse(b.date))
  return upcoming[0]?.round ?? rounds.value.at(-1)?.number ?? null
})
const activeRound = computed(() => selectedRound.value ?? firstScheduledRound.value ?? 1)
const roundMatches = computed(() =>
  matches.value
    .filter((match) => match.round === activeRound.value)
    .sort((a, b) => Date.parse(a.date) - Date.parse(b.date)),
)
const nextMatchId = computed(() => {
  const playerClubId = saveStore.currentSave?.playerClubId
  return (
    matches.value
      .filter(
        (match) =>
          match.status !== 'simulated' &&
          (match.homeClubId === playerClubId || match.awayClubId === playerClubId),
      )
      .sort((a, b) => Date.parse(a.date) - Date.parse(b.date))[0]?.id ?? null
  )
})

function setRound(event: Event): void {
  const value = Number((event.target as HTMLSelectElement).value)
  selectedRound.value = Number.isInteger(value) ? value : null
}

function clubName(id: string): string {
  return clubNames.value[id] ?? id
}

function formatDate(value: string): string {
  return d(new Date(value), 'short')
}

async function loadCalendar() {
  loading.value = true
  try {
    const [competitions, allMatches, clubs] = await Promise.all([
      competitionsRepo.getCurrentSeason(),
      matchesRepo.getAll(),
      clubsRepo.getAll(),
    ])
    const clubId = saveStore.currentSave?.playerClubId
    competition.value =
      competitions.find((item) => clubId && item.clubIds.includes(clubId)) ??
      competitions[0] ??
      null
    if (competition.value) {
      matches.value = allMatches.filter((match) => match.competitionId === competition.value?.id)
    }
    clubNames.value = Object.fromEntries(
      clubs.map((club) => [club.id, club.shortName || club.name]),
    )
  } finally {
    loading.value = false
  }
}

onMounted(loadCalendar)
watch(() => saveStore.currentSave?.currentDate, loadCalendar)
</script>

<style scoped>
.page-title {
  margin: 0;
  color: var(--color-text);
  font-family: var(--font-display);
  font-size: 22px;
  font-weight: 500;
}
.competition-name {
  margin: 4px 0 var(--spacing-sm);
  color: var(--color-text-secondary);
  font-size: 12px;
}
.round-picker {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--spacing-sm);
  margin-bottom: var(--spacing-sm);
  padding: 10px 12px;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-control);
  color: var(--color-text);
  font-size: 13px;
}
.round-picker select {
  padding: 6px 10px;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-control);
  color: var(--color-text);
}
.fixture-list {
  display: grid;
}
.fixture {
  display: grid;
  grid-template-columns: 110px minmax(0, 1fr) 64px minmax(0, 1fr);
  align-items: center;
  gap: var(--spacing-sm);
  padding: 12px;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-bottom-width: 0;
  color: var(--color-text);
  text-decoration: none;
  font-size: 13px;
}
.fixture:first-child {
  border-radius: var(--radius-card) var(--radius-card) 0 0;
}
.fixture:last-child {
  border-bottom-width: 1px;
  border-radius: 0 0 var(--radius-card) var(--radius-card);
}
.fixture.next {
  border-color: var(--color-primary);
}
.date,
.score,
.vs {
  font-family: var(--font-mono);
  font-size: 11px;
}
.date,
.vs {
  color: var(--color-text-secondary);
}
.score,
.vs {
  text-align: center;
}
.team {
  text-align: right;
}
.team.home {
  text-align: left;
}
.muted {
  color: var(--color-text-secondary);
  font-size: 12px;
}
.center,
.empty {
  padding: 32px;
  text-align: center;
}
@media (max-width: 700px) {
  .fixture {
    grid-template-columns: 1fr 56px 1fr;
  }
  .date {
    grid-column: 1 / -1;
    text-align: center;
  }
}
</style>
