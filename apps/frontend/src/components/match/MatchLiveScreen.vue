<template>
  <div class="h-dvh flex flex-col overflow-hidden bg-surface" data-testid="match-live-screen">
    <MatchLiveHeader
      :match="match"
      :home-club="homeClub"
      :away-club="awayClub"
      :home-club-name="homeClubName"
      :away-club-name="awayClubName"
      :home-goals="homeGoals"
      :away-goals="awayGoals"
      :events="events"
      :minute="minute"
      :period="period"
      :is-paused="isPaused"
      :decision-lines="decisionLines"
      :player-name="playerName"
    />
    <p v-if="error" role="alert" class="px-4 py-2 bg-error/15 text-error text-xs font-semibold">
      {{ error }}
    </p>
    <SegmentedControl v-model="tab" class="lg:hidden mx-3 mt-2" :options="tabs" />

    <div
      class="flex-1 min-h-0 p-3 lg:grid lg:grid-cols-[minmax(270px,20rem)_minmax(0,1fr)_minmax(260px,19rem)] lg:gap-3"
    >
      <MatchTeamPanel
        class="h-full"
        :class="visibleOn('teams')"
        :managed-name="isManagedAway ? awayShort : homeShort"
        :opponent-name="isManagedAway ? homeShort : awayShort"
        :managed-rows="managedRows"
        :opponent-rows="opponentRows"
        :can-change="canChange"
        @select-player="$emit('open-tactics', $event)"
      />
      <MatchLivePitch
        class="h-full"
        :class="visibleOn('pitch')"
        :passing-lines="passingLines"
        :heat-map="heatMap"
        :starters="managedTokens"
        :opponents="opponentTokens"
        :can-change="canChange"
        @click-player="$emit('open-tactics', $event)"
      />
      <div class="h-full min-h-0 flex-col gap-3" :class="visibleOn('stats', 'events')">
        <section
          class="rounded-2xl bg-surface-container-low border border-outline-variant/15 p-3"
          :class="tab === 'stats' ? 'block' : 'hidden lg:block'"
        >
          <h2 class="sr-only">{{ t('match.matchStats') }}</h2>
          <MatchStatBars :stats="stats" compact />
        </section>
        <p
          v-if="advice"
          class="items-start gap-2 rounded-2xl bg-tertiary-container/10 border border-tertiary-container/25 p-3 text-xs text-on-surface leading-snug"
          :class="tab === 'stats' ? 'flex' : 'hidden lg:flex'"
          :title="t('match.assistantAlert')"
        >
          <span class="material-symbols-outlined text-[18px] text-tertiary-container">record_voice_over</span>
          {{ advice }}
        </p>
        <MatchEventFeed
          class="flex-1"
          :class="tab === 'events' ? '' : 'max-lg:hidden'"
          :events="events"
          :describe-event="describeEvent"
        />
      </div>
    </div>

    <MatchLiveControls
      :is-live="isLive"
      :is-paused="isPaused"
      :duration="duration"
      :passing-lines="passingLines"
      :heat-map="heatMap"
      :latest-event-text="latestEventText"
      :can-change="canChange"
      @toggle-playback="$emit('toggle-playback')"
      @set-speed="$emit('set-speed', $event)"
      @toggle-layer="toggleLayer"
      @open-tactics="$emit('open-tactics', '')"
      @skip-to-end="$emit('skip-to-end')"
      @leave="$emit('leave')"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Club, Match, MatchEvent } from '@eleven/shared-types'
import SegmentedControl from '@/components/app/SegmentedControl.vue'
import MatchEventFeed from '@/components/match/MatchEventFeed.vue'
import MatchLiveControls, { type PitchLayer } from '@/components/match/MatchLiveControls.vue'
import MatchLiveHeader from '@/components/match/MatchLiveHeader.vue'
import MatchLivePitch from '@/components/match/MatchLivePitch.vue'
import MatchStatBars from '@/components/match/MatchStatBars.vue'
import MatchTeamPanel from '@/components/match/MatchTeamPanel.vue'
import type { MatchPlayerRow, MatchToken } from '@/composables/useMatchTeams'
import type { MatchDuration } from '@/stores/useMatchSettingsStore'
import type { MatchStatRow } from '@/utils/matchStats'

type Tab = 'pitch' | 'teams' | 'stats' | 'events'

const props = defineProps<{
  match: Match
  homeClub: Club | null
  awayClub: Club | null
  homeClubName: string
  awayClubName: string
  homeGoals: number
  awayGoals: number
  events: MatchEvent[]
  minute: string
  period: string
  decisionLines: string[]
  stats: MatchStatRow[]
  advice: string
  latestEventText: string
  isManagedAway: boolean
  managedRows: MatchPlayerRow[]
  opponentRows: MatchPlayerRow[]
  managedTokens: MatchToken[]
  opponentTokens: MatchToken[]
  isLive: boolean
  isPaused: boolean
  duration: MatchDuration
  canChange: boolean
  error: string
  playerName: (playerId: string) => string
  describeEvent: (event: MatchEvent) => string
}>()

defineEmits<{
  'toggle-playback': []
  'set-speed': [duration: MatchDuration]
  /** With the player that the manager has in mind, if any. */
  'open-tactics': [playerId: string]
  'skip-to-end': []
  /** Only from a match of the past. */
  leave: []
}>()

const { t } = useI18n()

const homeShort = computed(() => props.homeClub?.shortName || props.homeClubName)
const awayShort = computed(() => props.awayClub?.shortName || props.awayClubName)

/** A narrow screen shows one part at a time. */
const tab = ref<Tab>('pitch')
const tabs = computed(() =>
  (['pitch', 'teams', 'stats', 'events'] as const).map((id) => ({
    id,
    label: t(`match.screen.tabs.${id}`),
  })),
)
const visibleOn = (...own: Tab[]) => (own.includes(tab.value) ? 'flex' : 'hidden lg:flex')

const passingLines = ref(false)
const heatMap = ref(false)
function toggleLayer(layer: PitchLayer) {
  if (layer === 'passing') passingLines.value = !passingLines.value
  else heatMap.value = !heatMap.value
}
</script>
