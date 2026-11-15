<template>
  <PageShell>
    <div v-if="!loading && match" class="match-view">
      <!-- Placar central (frame 11) -->
      <section class="scoreboard">
        <ClubCrest
          :club-id="match.homeClubId"
          :size="36"
        />
        <span class="team-name">{{ homeClubName }}</span>
        <div class="score">
          <span>{{ currentHomeGoals }}</span>
          <span class="sep">—</span>
          <span>{{ currentAwayGoals }}</span>
        </div>
        <span class="team-name">{{ awayClubName }}</span>
        <ClubCrest
          :club-id="match.awayClubId"
          :size="36"
        />
      </section>

      <div v-if="matchFinished" class="match-actions finish-actions">
        <BaseButton variant="primary" radius="control" @click="goToHome">
          Finalizar partida e ir para o Início
        </BaseButton>
      </div>

      <div v-if="!matchFinished" class="match-actions">
        <BaseButton
          v-if="isLiveMatch && isManagedTeamInMatch"
          variant="accent"
          radius="control"
          @click="toggleTeamPanel"
        >
          {{ showTeamPanel ? 'Fechar meu time' : 'Meu time' }}
        </BaseButton>
        <BaseButton
          v-if="isLiveMatch"
          variant="ghost"
          radius="control"
          @click="liveMatch.isPaused ? liveMatch.resume() : liveMatch.pause()"
        >
          {{ liveMatch.isPaused ? 'Retomar partida' : 'Pausar partida' }}
        </BaseButton>
        <BaseButton
          variant="primary"
          radius="control"
          class="instant-btn"
          @click="skipToSummary"
        >
          ⚡ Simulação Instantânea (Pular para o Fim)
        </BaseButton>
      </div>

      <section v-if="showTeamPanel" class="team-panel panel">
        <header class="team-panel-header">
          <div>
            <h3>Meu time</h3>
            <p>
              {{ liveMatch.minute }}' · {{ liveMatch.score.homeGoals }}–{{
                liveMatch.score.awayGoals
              }}
            </p>
          </div>
          <div class="team-controls">
            <label>
              <span>Formação</span>
              <select :value="managedTactics?.formation" @change="updateFormation">
                <option v-for="formation in formations" :key="formation" :value="formation">
                  {{ formation }}
                </option>
              </select>
            </label>
            <label>
              <span>Estilo</span>
              <select :value="managedTactics?.style" @change="updateStyle">
                <option value="offensive">Ofensivo</option>
                <option value="balanced">Equilibrado</option>
                <option value="defensive">Defensivo</option>
              </select>
            </label>
          </div>
        </header>
        <div class="quick-presets">
          <button
            v-for="preset in tacticalPresets"
            :key="preset.id"
            type="button"
            class="preset-btn"
            :class="{ active: managedTactics?.style === preset.style && activePresetId === preset.id }"
            @click="applyTacticalPreset(preset)"
          >
            {{ preset.label }}
          </button>
        </div>
        <p v-if="teamActionError" class="team-action-error" role="alert">
          {{ teamActionError }}
        </p>
        <div class="team-player-lists">
          <div>
            <h4>Titulares</h4>
            <button
              v-for="entry in managedTactics?.lineup ?? []"
              :key="entry.playerId"
              type="button"
              class="team-player"
              :class="{ selected: selectedOutgoingId === entry.playerId }"
              @click="selectedOutgoingId = entry.playerId"
            >
              <span>{{ playerName(entry.playerId) }}</span>
              <strong>{{ entry.position }}</strong>
            </button>
          </div>
          <div>
            <h4>Reservas · escolha quem entra</h4>
            <button
              v-for="playerId in managedTactics?.substitutes ?? []"
              :key="playerId"
              type="button"
              class="team-player"
              :disabled="!selectedOutgoingId"
              @click="makeSubstitution(playerId)"
            >
              <span>{{ playerName(playerId) }}</span>
              <strong>Entrar</strong>
            </button>
          </div>
        </div>
      </section>

      <FootballPitch class="live-pitch" :players="pitchPlayers" live />

      <p class="live-label">
        {{ matchFinished ? t('match.fulltime') : `AO VIVO • ${currentMinute}'` }} • 11x11
      </p>

      <div class="match-content">
        <!-- Narração -->
        <section class="panel">
          <h3>{{ t('match.title') }}</h3>
          <p v-if="liveMatch.error" class="team-action-error" role="alert">
            {{ liveMatch.error }}
          </p>
          <div ref="feedContainer" class="feed">
            <div v-for="(e, i) in displayedEvents" :key="i" class="event">
              <span class="minute">{{ e.minute }}'</span>
              <span class="desc">{{ getEventText(e) }}</span>
            </div>
            <p v-if="displayedEvents.length === 0" class="muted">…</p>
          </div>
          <BaseButton v-if="!matchFinished" variant="ghost" radius="control" @click="skipToSummary">
            {{ t('common.finish') }}
          </BaseButton>
          <BaseButton v-else variant="primary" radius="control" @click="goToHome">
            Finalizar e ir para o Início
          </BaseButton>
        </section>

        <!-- Estatísticas -->
        <aside class="panel stats">
          <h3>
            {{ t('match.possession') }} {{ currentStats.homePossession }}–{{
              currentStats.awayPossession
            }}%
          </h3>
          <div class="bar">
            <span class="bh" :style="{ width: currentStats.homePossession + '%' }" /><span
              class="ba"
              :style="{ width: currentStats.awayPossession + '%' }"
            />
          </div>
          <div class="srow">
            <span>{{ currentStats.homeShots }}</span
            ><label>{{ t('match.shots') }}</label
            ><span>{{ currentStats.awayShots }}</span>
          </div>
          <div class="srow">
            <span>{{ currentStats.homeShotsOnTarget }}</span
            ><label>{{ t('match.shotsOnTarget') }}</label
            ><span>{{ currentStats.awayShotsOnTarget }}</span>
          </div>
          <div class="srow">
            <span>{{ currentStats.homexG.toFixed(2) }}</span
            ><label>xG</label><span>{{ currentStats.awayxG.toFixed(2) }}</span>
          </div>
          <div class="srow">
            <span>{{ currentStats.homeFouls }}</span
            ><label>Faltas</label><span>{{ currentStats.awayFouls }}</span>
          </div>
          <div class="srow">
            <span class="card-ic"
              ><svg width="10" height="12" viewBox="0 0 10 12" aria-hidden="true">
                <rect width="10" height="12" rx="1.5" fill="var(--color-warning)" /></svg
              >{{ currentStats.homeYellowCards }}</span
            ><label>{{ t('match.cards.yellow') }}</label
            ><span class="card-ic"
              ><svg width="10" height="12" viewBox="0 0 10 12" aria-hidden="true">
                <rect width="10" height="12" rx="1.5" fill="var(--color-warning)" /></svg
              >{{ currentStats.awayYellowCards }}</span
            >
          </div>
          <div class="srow">
            <span class="card-ic"
              ><svg width="10" height="12" viewBox="0 0 10 12" aria-hidden="true">
                <rect width="10" height="12" rx="1.5" fill="var(--color-danger)" /></svg
              >{{ currentStats.homeRedCards }}</span
            ><label>{{ t('match.cards.red') }}</label
            ><span class="card-ic"
              ><svg width="10" height="12" viewBox="0 0 10 12" aria-hidden="true">
                <rect width="10" height="12" rx="1.5" fill="var(--color-danger)" /></svg
              >{{ currentStats.awayRedCards }}</span
            >
          </div>
        </aside>
      </div>

      <!-- Destaques -->
      <section v-if="matchFinished && highlights.length > 0" class="panel highlights">
        <h3>Destaques</h3>
        <div class="hl-grid">
          <div v-for="(h, i) in highlights" :key="i" class="hl-card">{{ getEventText(h) }}</div>
        </div>
      </section>

      <section v-if="matchFinished" class="panel post-match">
        <header class="post-match-heading">
          <div>
            <h3>{{ t('match.postMatch.title') }}</h3>
            <p>{{ matchOutcome }}</p>
          </div>
          <strong v-if="playerOfTheMatch" class="player-of-match">
            {{ t('match.postMatch.playerOfTheMatch') }} ·
            {{ playerName(playerOfTheMatch.performance.playerId) }}
            <span>{{ playerOfTheMatch.rating.toFixed(1) }}</span>
          </strong>
        </header>

        <div class="post-match-grid">
          <div>
            <h4>{{ t('match.postMatch.keyEvents') }}</h4>
            <div v-if="keyEvents.length" class="key-events">
              <div v-for="(event, index) in keyEvents" :key="`${event.minute}-${index}`">
                <span class="minute">{{ event.minute }}'</span>
                <span>{{ getEventText(event) }}</span>
              </div>
            </div>
            <p v-else class="muted">{{ t('match.postMatch.noKeyEvents') }}</p>
          </div>

          <div>
            <h4>{{ t('match.postMatch.performances') }}</h4>
            <table v-if="rankedPerformances.length" class="performance-table">
              <thead>
                <tr>
                  <th>{{ t('match.postMatch.player') }}</th>
                  <th>{{ t('match.postMatch.team') }}</th>
                  <th>{{ t('match.postMatch.minutes') }}</th>
                  <th>{{ t('match.postMatch.goals') }}</th>
                  <th>{{ t('match.postMatch.cards') }}</th>
                  <th>{{ t('match.postMatch.rating') }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="item in rankedPerformances" :key="item.performance.playerId">
                  <td>{{ playerName(item.performance.playerId) }}</td>
                  <td>{{ teamNameForPlayer(item.performance.playerId) }}</td>
                  <td>{{ item.performance.minutesPlayed }}'</td>
                  <td>{{ item.performance.goals }}</td>
                  <td>
                    <span
                      v-if="item.performance.yellowCards"
                      class="card-count yellow"
                      :title="t('match.cards.yellow')"
                    >
                      {{ item.performance.yellowCards }}
                    </span>
                    <span
                      v-if="item.performance.redCards"
                      class="card-count red"
                      :title="t('match.cards.red')"
                    >
                      {{ item.performance.redCards }}
                    </span>
                    <span v-if="item.performance.injured" class="injury-label">
                      {{ t('squad.injured') }}
                    </span>
                  </td>
                  <td class="performance-rating">{{ item.rating.toFixed(1) }}</td>
                </tr>
              </tbody>
            </table>
            <p v-else class="muted">{{ t('match.postMatch.noPerformances') }}</p>
          </div>
        </div>
      </section>
    </div>

    <div v-else-if="loading" class="muted center">{{ t('common.loading') }}</div>
    <div v-else class="muted center" role="alert">
      {{ matchError || t('common.empty') }}
    </div>
  </PageShell>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted, computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type {
  Formation,
  Match,
  MatchEvent,
  MatchStats,
  PlayerMatchPerformance,
  Player,
  PositionCode,
  TacticalInstruction,
  TacticalStyle,
} from '@eleven/shared-types'
import matchesRepo from '@/db/repositories/matchesRepo'
import clubsRepo from '@/db/repositories/clubsRepo'
import playersRepo from '@/db/repositories/playersRepo'
import { useSaveStore } from '@/stores/useSaveStore'
import { useLiveMatchStore } from '@/stores/useLiveMatchStore'
import { useMatchSettingsStore } from '@/stores/useMatchSettingsStore'
import PageShell from '@/components/base/PageShell.vue'
import ClubCrest from '@/components/app/ClubCrest.vue'
import FootballPitch, { type PitchPlayer } from '@/components/app/FootballPitch.vue'
import BaseButton from '@/components/base/BaseButton.vue'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const saveStore = useSaveStore()
const liveMatch = useLiveMatchStore()
const matchSettings = useMatchSettingsStore()

const loading = ref(true)
const match = ref<Match | null>(null)
const matchError = ref('')
const isLiveMatch = ref(false)
const showTeamPanel = ref(false)
const teamActionError = ref('')
const selectedOutgoingId = ref('')
const playerDirectory = ref(new Map<string, Player>())
const homeClubName = ref('')
const awayClubName = ref('')
const allEvents = ref<MatchEvent[]>([])
const displayedEvents = ref<MatchEvent[]>([])
const matchFinished = ref(false)
const currentHomeGoals = ref(0)
const currentAwayGoals = ref(0)
const currentMinute = ref(0)
const replayStats = ref<MatchStats>({
  homePossession: 50,
  awayPossession: 50,
  homeShots: 0,
  awayShots: 0,
  homeShotsOnTarget: 0,
  awayShotsOnTarget: 0,
  homeFouls: 0,
  awayFouls: 0,
  homeYellowCards: 0,
  awayYellowCards: 0,
  homeRedCards: 0,
  awayRedCards: 0,
  homexG: 0,
  awayxG: 0,
})

const formations: Formation[] = ['4-4-2', '4-3-3', '3-5-2', '5-4-1']
const isManagedTeamInMatch = computed(
  () =>
    Boolean(match.value) &&
    (match.value?.homeClubId === saveStore.currentSave?.playerClubId ||
      match.value?.awayClubId === saveStore.currentSave?.playerClubId),
)
const managedTactics = computed(() => {
  const tactics = liveMatch.currentTactics
  const clubId = saveStore.currentSave?.playerClubId
  if (!tactics || !clubId || !match.value) return null
  if (match.value.homeClubId === clubId) return tactics.home
  if (match.value.awayClubId === clubId) return tactics.away
  return null
})

// 4-3-3 estático para o modo ao vivo (visual do frame 11)
const pitchSlots: Record<Formation, Array<{ x: number; y: number }>> = {
  '4-3-3': [
    { x: 50, y: 86 },
    { x: 14, y: 66 },
    { x: 36, y: 71 },
    { x: 64, y: 71 },
    { x: 86, y: 66 },
    { x: 28, y: 47 },
    { x: 50, y: 52 },
    { x: 72, y: 47 },
    { x: 18, y: 24 },
    { x: 50, y: 16 },
    { x: 82, y: 24 },
  ],
  '4-4-2': [
    { x: 50, y: 86 },
    { x: 14, y: 66 },
    { x: 36, y: 71 },
    { x: 64, y: 71 },
    { x: 86, y: 66 },
    { x: 14, y: 48 },
    { x: 36, y: 51 },
    { x: 64, y: 51 },
    { x: 86, y: 48 },
    { x: 39, y: 24 },
    { x: 61, y: 24 },
  ],
  '3-5-2': [
    { x: 50, y: 86 },
    { x: 25, y: 69 },
    { x: 50, y: 73 },
    { x: 75, y: 69 },
    { x: 10, y: 48 },
    { x: 30, y: 51 },
    { x: 50, y: 55 },
    { x: 70, y: 51 },
    { x: 90, y: 48 },
    { x: 42, y: 24 },
    { x: 58, y: 24 },
  ],
  '5-4-1': [
    { x: 50, y: 86 },
    { x: 10, y: 66 },
    { x: 30, y: 71 },
    { x: 50, y: 73 },
    { x: 70, y: 71 },
    { x: 90, y: 66 },
    { x: 17, y: 48 },
    { x: 39, y: 51 },
    { x: 61, y: 51 },
    { x: 83, y: 48 },
    { x: 50, y: 24 },
  ],
}
const pitchPlayers = computed<PitchPlayer[]>(() => {
  const slots = pitchSlots[managedTactics.value?.formation ?? '4-3-3']
  const lineup = managedTactics.value?.lineup
  if (isLiveMatch.value && lineup) {
    return lineup.slice(0, slots.length).map((entry, index): PitchPlayer => {
      const player = playerDirectory.value.get(entry.playerId)
      const point = slots[index]
      return {
        id: entry.playerId,
        slot: entry.slot ?? index,
        x: point?.x ?? 50,
        y: point?.y ?? 50,
        inicial:
          player?.name
            .split(/\s+/)
            .map((part) => part[0])
            .slice(0, 2)
            .join('')
            .toUpperCase() ?? '?',
        label: player?.displayName || player?.name || 'Jogador',
        position: entry.position as PositionCode,
        isGK: entry.position === 'GK',
      }
    })
  }
  return slots.map(
    (s, i): PitchPlayer => ({
      x: s.x,
      y: s.y,
      inicial: String(i === 0 ? 'GK' : i + 1),
      label: i === 0 ? 'GOL' : `J${i}`,
      isGK: i === 0,
    }),
  )
})

const highlights = computed(() => allEvents.value.filter((e) => e.type === 'tactic_highlight'))
const keyEvents = computed(() =>
  allEvents.value.filter((event) =>
    ['goal', 'yellow_card', 'red_card', 'substitution', 'injury'].includes(event.type),
  ),
)
const matchPerformances = computed(
  () => match.value?.playerPerformances ?? liveMatch.playerPerformances,
)
const rankedPerformances = computed(() =>
  matchPerformances.value
    .map((performance) => ({ performance, rating: performanceRating(performance) }))
    .sort(
      (a, b) =>
        b.rating - a.rating ||
        b.performance.minutesPlayed - a.performance.minutesPlayed ||
        playerName(a.performance.playerId).localeCompare(playerName(b.performance.playerId)),
    ),
)
const playerOfTheMatch = computed(() =>
  rankedPerformances.value.find((item) => item.performance.minutesPlayed > 0),
)
const matchOutcome = computed(() => {
  const homeGoals = currentHomeGoals.value
  const awayGoals = currentAwayGoals.value
  if (homeGoals === awayGoals) return t('match.postMatch.draw')
  const winner = homeGoals > awayGoals ? homeClubName.value : awayClubName.value
  return t('match.postMatch.winner', { team: winner })
})
const currentStats = computed(() => (isLiveMatch.value ? liveMatch.stats : replayStats.value))

function performanceRating(performance: PlayerMatchPerformance): number {
  const playerClubId = playerDirectory.value.get(performance.playerId)?.clubId
  const won =
    playerClubId === match.value?.homeClubId
      ? currentHomeGoals.value > currentAwayGoals.value
      : currentAwayGoals.value > currentHomeGoals.value
  const lost =
    playerClubId === match.value?.homeClubId
      ? currentHomeGoals.value < currentAwayGoals.value
      : currentAwayGoals.value < currentHomeGoals.value
  return Math.max(
    1,
    Math.min(
      10,
      6 +
        (performance.minutesPlayed > 0 ? (won ? 0.3 : lost ? -0.3 : 0) : 0) +
        performance.goals * 0.8 -
        performance.yellowCards * 0.3 -
        performance.redCards * 2 -
        (performance.injured ? 0.5 : 0),
    ),
  )
}

function teamNameForPlayer(playerId: string): string {
  const clubId = playerDirectory.value.get(playerId)?.clubId
  if (clubId === match.value?.homeClubId) return homeClubName.value
  if (clubId === match.value?.awayClubId) return awayClubName.value
  return '—'
}

let eventTimer: number | undefined

watch(
  () => liveMatch.minute,
  (minute) => {
    if (!isLiveMatch.value) return
    currentMinute.value = minute
    allEvents.value = liveMatch.events
    displayedEvents.value = liveMatch.events.filter((event) => event.type !== 'tactic_highlight')
    currentHomeGoals.value = liveMatch.score.homeGoals
    currentAwayGoals.value = liveMatch.score.awayGoals
    matchFinished.value = liveMatch.finished
  },
)
watch(
  () => matchSettings.minuteInterval,
  () => {
    if (!isLiveMatch.value && eventTimer !== undefined && !matchFinished.value) {
      startNarration()
    }
  },
)

onMounted(async () => {
  try {
    const matchId = route.params.id as string
    if (matchId) {
      const m = await matchesRepo.getById(matchId)
      if (m) {
        match.value = m
        const [hc, ac] = await Promise.all([
          clubsRepo.getById(m.homeClubId),
          clubsRepo.getById(m.awayClubId),
        ])
        homeClubName.value = hc?.shortName || hc?.name || m.homeClubId
        awayClubName.value = ac?.shortName || ac?.name || m.awayClubId

        if (m.status === 'live') {
          const [homePlayers, awayPlayers] = await Promise.all([
            playersRepo.getByClubId(m.homeClubId),
            playersRepo.getByClubId(m.awayClubId),
          ])
          playerDirectory.value = new Map(
            [...homePlayers, ...awayPlayers].map((player) => [player.id, player]),
          )
          await liveMatch.startMatch(
            m,
            { clubId: m.homeClubId, tactics: m.tactics.home, players: homePlayers },
            { clubId: m.awayClubId, tactics: m.tactics.away, players: awayPlayers },
            saveStore.currentSave?.playerClubId ?? '',
            saveStore.currentSave?.id ?? '',
          )
          isLiveMatch.value = true
          currentMinute.value = liveMatch.minute
          allEvents.value = liveMatch.events
          displayedEvents.value = liveMatch.events.filter(
            (event) => event.type !== 'tactic_highlight',
          )
          currentHomeGoals.value = liveMatch.score.homeGoals
          currentAwayGoals.value = liveMatch.score.awayGoals
          matchFinished.value = liveMatch.finished
        } else {
          const [homePlayers, awayPlayers] = await Promise.all([
            playersRepo.getByClubId(m.homeClubId),
            playersRepo.getByClubId(m.awayClubId),
          ])
          playerDirectory.value = new Map(
            [...homePlayers, ...awayPlayers].map((player) => [player.id, player]),
          )
          if (m.events) allEvents.value = [...m.events].sort((a, b) => a.minute - b.minute)
          if (m.result) {
            currentHomeGoals.value = 0
            currentAwayGoals.value = 0
          }
          startNarration()
        }
      } else {
        matchError.value = 'Partida não encontrada.'
      }
    }
  } catch (cause) {
    matchError.value = cause instanceof Error ? cause.message : String(cause)
  } finally {
    loading.value = false
  }
})

onUnmounted(() => {
  if (eventTimer) clearInterval(eventTimer)
})

function startNarration() {
  if (eventTimer !== undefined) clearInterval(eventTimer)
  eventTimer = window.setInterval(() => {
    currentMinute.value++
    const minEvents = allEvents.value.filter(
      (e) => e.minute === currentMinute.value && e.type !== 'tactic_highlight',
    )
    if (minEvents.length > 0) {
      displayedEvents.value.push(...minEvents)
      minEvents.forEach((e) => {
        if (e.type === 'goal') {
          if (e.clubId === match.value?.homeClubId) currentHomeGoals.value++
          else currentAwayGoals.value++
        }
      })
    }
    updateProportionalStats(currentMinute.value)
    if (currentMinute.value >= 90) finishNarration()
  }, matchSettings.minuteInterval)
}

function updateProportionalStats(minute: number) {
  if (!match.value) return
  const fs = match.value.stats
  if (!fs) return
  const f = Math.min(minute / 90, 1)
  replayStats.value = {
    homePossession: fs.homePossession || 50,
    awayPossession: fs.awayPossession || 50,
    homeShots: Math.floor(fs.homeShots * f),
    awayShots: Math.floor(fs.awayShots * f),
    homeShotsOnTarget: Math.floor(fs.homeShotsOnTarget * f),
    awayShotsOnTarget: Math.floor(fs.awayShotsOnTarget * f),
    homeFouls: Math.floor(fs.homeFouls * f),
    awayFouls: Math.floor(fs.awayFouls * f),
    homeYellowCards: Math.floor(fs.homeYellowCards * f),
    awayYellowCards: Math.floor(fs.awayYellowCards * f),
    homeRedCards: Math.floor(fs.homeRedCards * f),
    awayRedCards: Math.floor(fs.awayRedCards * f),
    homexG: fs.homexG * f,
    awayxG: fs.awayxG * f,
  }
}

function goToHome(): void {
  router.push('/game/inbox')
}

function skipToSummary() {
  if (isLiveMatch.value) {
    liveMatch.finishImmediately()
    matchFinished.value = true
    currentMinute.value = 90
    displayedEvents.value = liveMatch.events.filter((e) => e.type !== 'tactic_highlight')
    currentHomeGoals.value = liveMatch.score.homeGoals
    currentAwayGoals.value = liveMatch.score.awayGoals
  } else {
    finishNarration()
  }
}

function finishNarration() {
  if (eventTimer) clearInterval(eventTimer)
  matchFinished.value = true
  displayedEvents.value = allEvents.value.filter((e) => e.type !== 'tactic_highlight')
  currentMinute.value = 90
  if (match.value?.result) {
    currentHomeGoals.value = match.value.result.homeGoals
    currentAwayGoals.value = match.value.result.awayGoals
  }
  if (match.value?.stats) {
    replayStats.value = { ...match.value.stats }
  }
}

function playerName(playerId: string): string {
  const player = playerDirectory.value.get(playerId)
  return player?.displayName || player?.name || playerId
}

function toggleTeamPanel(): void {
  showTeamPanel.value = !showTeamPanel.value
  teamActionError.value = ''
  if (showTeamPanel.value) {
    selectedOutgoingId.value = ''
    liveMatch.pause()
  } else {
    liveMatch.resume()
  }
}

async function makeSubstitution(incomingPlayerId: string): Promise<void> {
  if (!selectedOutgoingId.value) return
  try {
    await liveMatch.substitute(selectedOutgoingId.value, incomingPlayerId)
    selectedOutgoingId.value = ''
    teamActionError.value = ''
  } catch (cause) {
    teamActionError.value = cause instanceof Error ? cause.message : String(cause)
  }
}

async function updateFormation(event: Event): Promise<void> {
  await liveMatch.setTactics({
    formation: (event.target as HTMLSelectElement).value as Formation,
  })
}

async function updateStyle(event: Event): Promise<void> {
  activePresetId.value = ''
  await liveMatch.setTactics({ style: (event.target as HTMLSelectElement).value as TacticalStyle })
}

const activePresetId = ref('')
const tacticalPresets: Array<{
  id: string
  label: string
  style: TacticalStyle
  instructions: TacticalInstruction[]
}> = [
  { id: 'all-out', label: 'Pressão Total', style: 'offensive', instructions: ['high_press', 'high_defensive_line'] },
  { id: 'balanced', label: 'Equilibrado', style: 'balanced', instructions: ['possession'] },
  { id: 'counter', label: 'Contra-Ataque', style: 'defensive', instructions: ['counter_attack', 'long_ball'] },
  { id: 'park-bus', label: 'Retranca', style: 'defensive', instructions: ['low_defensive_line'] },
]

async function applyTacticalPreset(preset: (typeof tacticalPresets)[number]): Promise<void> {
  activePresetId.value = preset.id
  await liveMatch.setTactics({ style: preset.style, instructions: preset.instructions })
}

function getEventText(event: MatchEvent) {
  return event.description
}
</script>

<style scoped>
.match-view {
  display: grid;
  gap: var(--spacing-sm);
  max-width: 960px;
  margin: 0 auto;
}
.finish-actions {
  justify-content: center;
  padding: var(--spacing-sm) 0;
}
.quick-presets {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.preset-btn {
  padding: 5px 10px;
  border-radius: 9999px;
  border: 1px solid var(--color-border);
  background: var(--color-bg);
  color: var(--color-text);
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
}
.preset-btn.active {
  background: var(--color-primary);
  border-color: var(--color-primary);
  color: #fff;
}
.scoreboard {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--spacing-sm);
  padding: var(--spacing-md);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  box-shadow: var(--shadow-card);
}
.match-actions {
  display: flex;
  justify-content: flex-end;
  gap: var(--spacing-xs);
}
.team-panel {
  padding: var(--spacing-md);
}
.team-panel-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--spacing-md);
}
.team-panel-header h3,
.team-player-lists h4 {
  margin: 0;
  color: var(--color-text);
  font-size: 13px;
}
.team-panel-header p {
  margin: 4px 0 0;
  color: var(--color-text-secondary);
  font-family: var(--font-mono);
  font-size: 11px;
}
.team-controls {
  display: flex;
  gap: var(--spacing-sm);
}
.team-controls label {
  display: grid;
  gap: 4px;
  color: var(--color-text-secondary);
  font-size: 10px;
}
.team-controls select {
  min-width: 100px;
  padding: 6px 8px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-control);
  background: var(--color-surface);
  color: var(--color-text);
}
.team-player-lists {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--spacing-md);
  margin-top: var(--spacing-sm);
}
.team-player-lists > div {
  display: grid;
  align-content: start;
  gap: 4px;
  min-width: 0;
}
.team-player {
  display: flex;
  justify-content: space-between;
  gap: var(--spacing-xs);
  padding: 7px 9px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-control);
  background: var(--color-surface-muted);
  color: var(--color-text);
  font: inherit;
  font-size: 11px;
  text-align: left;
  cursor: pointer;
}
.team-player span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.team-player strong {
  color: var(--color-primary);
  font-family: var(--font-mono);
}
.team-player.selected {
  border-color: var(--color-primary);
  background: color-mix(in srgb, var(--color-primary) 12%, var(--color-surface));
}
.team-player:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}
.team-action-error {
  margin: var(--spacing-xs) 0;
  color: var(--color-danger);
  font-size: 11px;
}
.team-name {
  font-family: var(--font-display);
  font-size: 18px;
  color: var(--color-text);
}
.score {
  font-family: var(--font-display);
  font-size: 32px;
  font-weight: 600;
  color: var(--color-primary);
  display: flex;
  gap: 10px;
}
.sep {
  color: var(--color-text-secondary);
}
.live-pitch {
  width: 100%;
}
.live-label {
  margin: -6px 0 0;
  text-align: center;
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--color-text-secondary);
}
.match-content {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 300px;
  gap: var(--spacing-sm);
}
.panel {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  box-shadow: var(--shadow-card);
  padding: var(--spacing-md);
  display: grid;
  gap: 10px;
  align-content: start;
}
.panel h3 {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--color-text);
}
.feed {
  max-height: 320px;
  overflow-y: auto;
  display: grid;
  gap: 8px;
}
.event {
  display: flex;
  gap: 8px;
  padding: 8px 0;
  border-bottom: 1px solid var(--color-border);
}
.minute {
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--color-text-secondary);
  min-width: 28px;
}
.desc {
  font-size: 13px;
  color: var(--color-text);
}
.muted {
  color: var(--color-text-secondary);
  font-size: 12px;
}
.center {
  text-align: center;
  padding: 48px 0;
}
.srow {
  display: flex;
  justify-content: space-between;
  font-family: var(--font-mono);
  font-size: 12px;
  color: var(--color-text);
}
.card-ic {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.srow label {
  color: var(--color-text-secondary);
}
.bar {
  display: flex;
  height: 6px;
  border-radius: 9999px;
  overflow: hidden;
  background: var(--color-border);
}
.bh {
  background: var(--color-primary);
}
.ba {
  background: var(--color-danger);
}
.highlights .hl-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: var(--spacing-xs);
}
.post-match-heading {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: var(--spacing-sm);
}
.post-match-heading p {
  margin: 4px 0 0;
  color: var(--color-text-secondary);
  font-size: 12px;
}
.player-of-match {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  color: var(--color-text);
  font-size: 12px;
}
.player-of-match span {
  padding: 2px 6px;
  border-radius: var(--radius-pill);
  background: var(--color-primary);
  color: var(--color-on-primary, white);
  font-family: var(--font-mono);
}
.post-match-grid {
  display: grid;
  grid-template-columns: minmax(220px, 0.8fr) minmax(0, 1.6fr);
  gap: var(--spacing-md);
}
.post-match-grid > div {
  min-width: 0;
}
.post-match-grid h4 {
  margin: 0 0 var(--spacing-xs);
  color: var(--color-text-secondary);
  font-size: 11px;
  text-transform: uppercase;
}
.key-events {
  display: grid;
  gap: 5px;
}
.key-events > div {
  display: flex;
  gap: 8px;
  padding: 6px 0;
  border-bottom: 1px solid var(--color-border);
  color: var(--color-text);
  font-size: 12px;
}
.performance-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 11px;
}
.performance-table th,
.performance-table td {
  padding: 7px 6px;
  border-bottom: 1px solid var(--color-border);
  text-align: left;
  white-space: nowrap;
}
.performance-table th {
  color: var(--color-text-secondary);
  font-weight: 500;
}
.performance-rating {
  color: var(--color-primary);
  font-family: var(--font-mono);
  font-weight: 700;
}
.card-count {
  display: inline-block;
  min-width: 17px;
  margin-right: 3px;
  border-radius: 3px;
  color: white;
  font-family: var(--font-mono);
  text-align: center;
}
.card-count.yellow {
  background: var(--color-warning);
}
.card-count.red {
  background: var(--color-danger);
}
.injury-label {
  color: var(--color-danger);
}
.hl-card {
  padding: 10px 14px;
  background: var(--color-surface-muted);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-control);
  font-size: 12px;
  color: var(--color-text);
}

@media (max-width: 900px) {
  .match-content {
    grid-template-columns: 1fr;
  }
  .post-match-grid {
    grid-template-columns: 1fr;
  }
}
@media (max-width: 600px) {
  .team-panel-header {
    flex-direction: column;
  }
  .team-player-lists {
    grid-template-columns: 1fr;
  }
  .post-match {
    overflow-x: auto;
  }
  .post-match-heading {
    flex-direction: column;
  }
}
</style>
