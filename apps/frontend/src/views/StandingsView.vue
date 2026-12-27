<template>
  <PageShell>
    <div class="page-head">
      <div class="title-group">
        <h1 class="page-title">{{ t('standings.title') }}</h1>
        <div class="tabs-nav">
          <button
            type="button"
            class="tab-btn"
            :class="{ active: currentTab === 'table' }"
            @click="currentTab = 'table'"
          >
            {{ t('standings.tabs.table') }}
          </button>
          <button
            type="button"
            class="tab-btn"
            :class="{ active: currentTab === 'scorers' }"
            @click="currentTab = 'scorers'"
          >
            ⚽ {{ t('standings.tabs.scorers') }}
          </button>
          <button
            type="button"
            class="tab-btn"
            :class="{ active: currentTab === 'assists' }"
            @click="currentTab = 'assists'"
          >
            🎯 {{ t('standings.tabs.assists') }}
          </button>
          <button
            type="button"
            class="tab-btn"
            :class="{ active: currentTab === 'ratings' }"
            @click="currentTab = 'ratings'"
          >
            ⭐ {{ t('standings.tabs.ratings') }}
          </button>
        </div>
      </div>

      <select
        v-if="leagueCompetitions.length > 1"
        v-model="selectedCompetitionId"
        class="comp-select"
      >
        <option v-for="c in leagueCompetitions" :key="c.id" :value="c.id">
          {{ c.name }}
        </option>
      </select>
    </div>

    <div v-if="loading" class="muted center pad">{{ t('common.loading') }}</div>

    <!-- Tabela da Liga -->
    <div v-else-if="currentTab === 'table'" class="table-scroll">
      <table class="standings-table">
        <thead>
          <tr>
            <th>{{ t('standings.columns.position') }}</th>
            <th class="club-column">{{ t('standings.columns.club') }}</th>
            <th>{{ t('standings.columns.played') }}</th>
            <th>{{ t('standings.columns.won') }}</th>
            <th>{{ t('standings.columns.drawn') }}</th>
            <th>{{ t('standings.columns.lost') }}</th>
            <th>{{ t('standings.columns.goalsFor') }}</th>
            <th>{{ t('standings.columns.goalsAgainst') }}</th>
            <th>{{ t('standings.columns.goalDiff') }}</th>
            <th>{{ t('standings.columns.points') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="rows.length === 0">
            <td colspan="10" class="muted center pad">{{ t('common.empty') }}</td>
          </tr>
          <tr
            v-for="(r, i) in rows"
            :key="r.clubId"
            :class="{
              leader: i === 0,
              promoted: promotionSpots > 0 && i < promotionSpots,
              relegated: relegationSpots > 0 && i >= rows.length - relegationSpots,
            }"
          >
            <td>{{ i + 1 }}</td>
            <td class="club-cell">
              <router-link :to="`/game/club/${r.clubId}`" class="club-link">
                <ClubCrest
                  :club-id="r.clubId"
                  :size="20"
                />
                <span>{{ clubName(r.clubId) }}</span>
              </router-link>
            </td>
            <td>{{ r.played }}</td>
            <td>{{ r.won }}</td>
            <td>{{ r.drawn }}</td>
            <td>{{ r.lost }}</td>
            <td>{{ r.goalsFor }}</td>
            <td>{{ r.goalsAgainst }}</td>
            <td>{{ r.goalsFor - r.goalsAgainst }}</td>
            <td><strong>{{ r.points }}</strong></td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Artilharia -->
    <div v-else-if="currentTab === 'scorers'" class="table-scroll">
      <table class="standings-table stats-table">
        <thead>
          <tr>
            <th style="width: 40px">#</th>
            <th class="player-column">{{ t('standings.stats.player') }}</th>
            <th class="club-column">{{ t('standings.columns.club') }}</th>
            <th>{{ t('standings.stats.matches') }}</th>
            <th>{{ t('standings.stats.goals') }}</th>
            <th>{{ t('standings.stats.average') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="topScorers.length === 0">
            <td colspan="6" class="muted center pad">{{ t('standings.stats.noGoals') }}</td>
          </tr>
          <tr v-for="(p, i) in topScorers" :key="p.playerId" :class="{ leader: i === 0 }">
            <td><strong>{{ i + 1 }}</strong></td>
            <td class="player-cell">
              <router-link :to="`/game/player/${p.playerId}`" class="player-link">
                <PlayerPhoto :playerId="p.playerId" :name="p.name" :size="28" />
                <span>{{ p.name }}</span>
              </router-link>
            </td>
            <td class="club-cell">
              <router-link v-if="p.clubId" :to="`/game/club/${p.clubId}`" class="club-link">
                <ClubCrest
                  :club-id="p.clubId"
                  :size="18"
                />
                <span>{{ clubName(p.clubId) }}</span>
              </router-link>
              <span v-else class="muted">—</span>
            </td>
            <td>{{ p.appearances }}</td>
            <td class="highlight-stat"><strong>{{ p.goals }}</strong></td>
            <td>{{ p.appearances > 0 ? (p.goals / p.appearances).toFixed(2) : '0.00' }}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Assistências -->
    <div v-else-if="currentTab === 'assists'" class="table-scroll">
      <table class="standings-table stats-table">
        <thead>
          <tr>
            <th style="width: 40px">#</th>
            <th class="player-column">{{ t('standings.stats.player') }}</th>
            <th class="club-column">{{ t('standings.columns.club') }}</th>
            <th>{{ t('standings.stats.matches') }}</th>
            <th>{{ t('standings.stats.assists') }}</th>
            <th>{{ t('standings.stats.average') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="topAssisters.length === 0">
            <td colspan="6" class="muted center pad">{{ t('standings.stats.noAssists') }}</td>
          </tr>
          <tr v-for="(p, i) in topAssisters" :key="p.playerId" :class="{ leader: i === 0 }">
            <td><strong>{{ i + 1 }}</strong></td>
            <td class="player-cell">
              <router-link :to="`/game/player/${p.playerId}`" class="player-link">
                <PlayerPhoto :playerId="p.playerId" :name="p.name" :size="28" />
                <span>{{ p.name }}</span>
              </router-link>
            </td>
            <td class="club-cell">
              <router-link v-if="p.clubId" :to="`/game/club/${p.clubId}`" class="club-link">
                <ClubCrest
                  :club-id="p.clubId"
                  :size="18"
                />
                <span>{{ clubName(p.clubId) }}</span>
              </router-link>
              <span v-else class="muted">—</span>
            </td>
            <td>{{ p.appearances }}</td>
            <td class="highlight-stat"><strong>{{ p.assists }}</strong></td>
            <td>{{ p.appearances > 0 ? (p.assists / p.appearances).toFixed(2) : '0.00' }}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Melhores Médias -->
    <div v-else-if="currentTab === 'ratings'" class="table-scroll">
      <table class="standings-table stats-table">
        <thead>
          <tr>
            <th style="width: 40px">#</th>
            <th class="player-column">{{ t('standings.stats.player') }}</th>
            <th class="club-column">{{ t('standings.columns.club') }}</th>
            <th>{{ t('standings.stats.matches') }}</th>
            <th>{{ t('standings.stats.goals') }}</th>
            <th>{{ t('standings.stats.assists') }}</th>
            <th>{{ t('standings.stats.averageRating') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="topRatings.length === 0">
            <td colspan="7" class="muted center pad">{{ t('standings.stats.noRatings') }}</td>
          </tr>
          <tr v-for="(p, i) in topRatings" :key="p.playerId" :class="{ leader: i === 0 }">
            <td><strong>{{ i + 1 }}</strong></td>
            <td class="player-cell">
              <router-link :to="`/game/player/${p.playerId}`" class="player-link">
                <PlayerPhoto :playerId="p.playerId" :name="p.name" :size="28" />
                <span>{{ p.name }}</span>
              </router-link>
            </td>
            <td class="club-cell">
              <router-link v-if="p.clubId" :to="`/game/club/${p.clubId}`" class="club-link">
                <ClubCrest
                  :club-id="p.clubId"
                  :size="18"
                />
                <span>{{ clubName(p.clubId) }}</span>
              </router-link>
              <span v-else class="muted">—</span>
            </td>
            <td>{{ p.appearances }}</td>
            <td>{{ p.goals }}</td>
            <td>{{ p.assists }}</td>
            <td class="highlight-stat"><strong>{{ p.rating.toFixed(2) }}</strong></td>
          </tr>
        </tbody>
      </table>
    </div>
  </PageShell>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Competition, Match, Standing, Player } from '@eleven/shared-types'
import { useSaveStore } from '@/stores/useSaveStore'
import matchesRepo from '@/db/repositories/matchesRepo'
import competitionsRepo from '@/db/repositories/competitionsRepo'
import clubsRepo from '@/db/repositories/clubsRepo'
import playersRepo from '@/db/repositories/playersRepo'
import { calculateStandings } from '@eleven/simulation-engine'
import PageShell from '@/components/base/PageShell.vue'
import ClubCrest from '@/components/app/ClubCrest.vue'
import PlayerPhoto from '@/components/app/PlayerPhoto.vue'

const { t } = useI18n()
const saveStore = useSaveStore()

const loading = ref(true)
const currentTab = ref<'table' | 'scorers' | 'assists' | 'ratings'>('table')
const leagueCompetitions = ref<Competition[]>([])
const selectedCompetitionId = ref('')
const allMatchesRef = ref<Match[]>([])
const allPlayersRef = ref<Player[]>([])
const clubs = ref<Record<string, string>>({})

const activeComp = computed(
  () => leagueCompetitions.value.find((c) => c.id === selectedCompetitionId.value) ?? null,
)
const promotionSpots = computed(() => activeComp.value?.rules.promotionSpots ?? 0)
const relegationSpots = computed(() => activeComp.value?.rules.relegationSpots ?? 0)

const compMatches = computed(() => {
  const comp = activeComp.value
  if (!comp) return []
  return allMatchesRef.value.filter((m) => m.competitionId === comp.id && m.status === 'simulated')
})

const rows = computed<Standing[]>(() => {
  const comp = activeComp.value
  if (!comp) return []
  return calculateStandings(
    compMatches.value,
    comp.clubIds,
    comp.rules.pointsForWin,
  )
})

interface PlayerStatRow {
  playerId: string
  name: string
  clubId: string | null
  appearances: number
  goals: number
  assists: number
  rating: number
}

const compPlayerStats = computed(() => {
  const comp = activeComp.value
  if (!comp) return []
  const playerMap = new Map(allPlayersRef.value.map((p) => [p.id, p]))
  const statsMap = new Map<
    string,
    { appearances: number; goals: number; assists: number; totalRating: number }
  >()

  for (const match of compMatches.value) {
    if (match.playerPerformances) {
      for (const perf of match.playerPerformances) {
        if (perf.minutesPlayed > 0) {
          const prev = statsMap.get(perf.playerId) ?? {
            appearances: 0,
            goals: 0,
            assists: 0,
            totalRating: 0,
          }
          const rating = Math.max(
            4,
            Math.min(
              10,
              6 +
                perf.goals * 0.8 +
                (perf.assists ?? 0) * 0.4 -
                perf.yellowCards * 0.4 -
                perf.redCards * 2,
            ),
          )
          statsMap.set(perf.playerId, {
            appearances: prev.appearances + 1,
            goals: prev.goals + perf.goals,
            assists: prev.assists + (perf.assists ?? 0),
            totalRating: prev.totalRating + rating,
          })
        }
      }
    } else if (match.events) {
      for (const event of match.events) {
        if (event.type === 'goal') {
          if (event.playerId) {
            const prev = statsMap.get(event.playerId) ?? {
              appearances: 1,
              goals: 0,
              assists: 0,
              totalRating: 7,
            }
            statsMap.set(event.playerId, { ...prev, goals: prev.goals + 1 })
          }
          if (event.relatedPlayerId) {
            const prev = statsMap.get(event.relatedPlayerId) ?? {
              appearances: 1,
              goals: 0,
              assists: 0,
              totalRating: 7,
            }
            statsMap.set(event.relatedPlayerId, { ...prev, assists: prev.assists + 1 })
          }
        }
      }
    }
  }

  const list: PlayerStatRow[] = []
  for (const [playerId, data] of statsMap.entries()) {
    const player = playerMap.get(playerId)
    if (!player) continue
    list.push({
      playerId,
      name: player.displayName || player.name,
      clubId: player.clubId,
      appearances: data.appearances || 1,
      goals: data.goals,
      assists: data.assists,
      rating: data.appearances > 0 ? data.totalRating / data.appearances : 6.0,
    })
  }

  return list
})

const topScorers = computed(() => {
  return [...compPlayerStats.value]
    .filter((p) => p.goals > 0)
    .sort((a, b) => b.goals - a.goals || a.appearances - b.appearances)
    .slice(0, 20)
})

const topAssisters = computed(() => {
  return [...compPlayerStats.value]
    .filter((p) => p.assists > 0)
    .sort((a, b) => b.assists - a.assists || a.appearances - b.appearances)
    .slice(0, 20)
})

const topRatings = computed(() => {
  return [...compPlayerStats.value]
    .filter((p) => p.appearances >= 2)
    .sort((a, b) => b.rating - a.rating || b.appearances - a.appearances)
    .slice(0, 20)
})

function clubName(id: string) {
  return clubs.value[id] ?? id
}

async function loadStandings() {
  loading.value = true
  try {
    const [comps, matches, all, players] = await Promise.all([
      competitionsRepo.getCurrentSeason(),
      matchesRepo.getAll(),
      clubsRepo.getAll(),
      playersRepo.getAll(),
    ])
    leagueCompetitions.value = comps.filter((c) => c.type === 'league')
    allMatchesRef.value = matches
    allPlayersRef.value = players
    const clubId = saveStore.currentSave?.playerClubId
    if (
      !selectedCompetitionId.value ||
      !leagueCompetitions.value.some((c) => c.id === selectedCompetitionId.value)
    ) {
      const defaultComp =
        leagueCompetitions.value.find((item) => clubId && item.clubIds.includes(clubId)) ??
        leagueCompetitions.value[0]
      selectedCompetitionId.value = defaultComp?.id ?? ''
    }
    const map: Record<string, string> = {}
    for (const c of all) map[c.id] = c.shortName || c.name
    clubs.value = map
  } finally {
    loading.value = false
  }
}

onMounted(loadStandings)
watch(() => saveStore.currentSave?.currentDate, loadStandings)
</script>

<style scoped>
.page-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--spacing-sm);
  margin-bottom: var(--spacing-md);
  flex-wrap: wrap;
}
.title-group {
  display: flex;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
}
.tabs-nav {
  display: flex;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-control);
  padding: 2px;
  gap: 2px;
}
.tab-btn {
  background: transparent;
  border: none;
  color: var(--color-text-secondary);
  padding: 6px 12px;
  border-radius: calc(var(--radius-control) - 2px);
  cursor: pointer;
  font-size: 13px;
  font-weight: 500;
  transition: all 0.2s ease;
}
.tab-btn:hover {
  color: var(--color-text);
}
.tab-btn.active {
  background: var(--color-primary);
  color: var(--color-on-primary, #09090b);
  font-weight: 700;
}
.comp-select {
  padding: 6px 10px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-control);
  background: var(--color-surface);
  color: var(--color-text);
  font-size: 13px;
}
.standings-table tr.promoted td:first-child {
  border-left: 3px solid #22c55e;
}
.standings-table tr.relegated td:first-child {
  border-left: 3px solid #ef4444;
}
.page-title {
  font-family: var(--font-display);
  font-size: 22px;
  font-weight: 500;
  color: var(--color-text);
  margin: 0;
}
.muted {
  color: var(--color-text-secondary);
  font-size: 12px;
}
.center {
  text-align: center;
}
.pad {
  padding: 24px;
}
.table-scroll {
  overflow-x: auto;
}
.standings-table {
  width: 100%;
  min-width: 720px;
  border-collapse: separate;
  border-spacing: 0 4px;
  color: var(--color-text);
  font-size: 13px;
}
.standings-table th {
  padding: 8px;
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--color-text-secondary);
  font-weight: 400;
  text-align: center;
}
.standings-table td {
  padding: 9px 8px;
  background: var(--color-surface);
  border-top: 1px solid var(--color-border);
  border-bottom: 1px solid var(--color-border);
  text-align: center;
}
.standings-table tbody tr td:first-child {
  border-left: 1px solid var(--color-border);
  border-radius: var(--radius-control) 0 0 var(--radius-control);
}
.standings-table tbody tr td:last-child {
  border-right: 1px solid var(--color-border);
  border-radius: 0 var(--radius-control) var(--radius-control) 0;
}
.standings-table tr.leader td {
  border-color: rgba(0, 229, 89, 0.4);
}
.standings-table .club-column {
  text-align: left;
}
.standings-table .player-column {
  text-align: left;
}
.standings-table .club-cell {
  text-align: left;
}
.club-link {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: inherit;
  text-decoration: none;
  transition: opacity 0.2s;
}
.club-link:hover {
  text-decoration: underline;
  opacity: 0.9;
}
.player-cell {
  text-align: left;
}
.player-link {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: inherit;
  text-decoration: none;
  font-weight: 600;
  transition: opacity 0.2s;
}
.player-link:hover {
  color: var(--color-primary);
}
.highlight-stat {
  font-family: var(--font-mono);
  font-size: 14px;
  color: var(--color-primary);
}
</style>