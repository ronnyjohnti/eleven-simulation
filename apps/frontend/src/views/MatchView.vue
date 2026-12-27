<template>
  <div class="match-command-engine flex flex-col gap-5 max-w-[1600px] mx-auto pb-16">
    <!-- Loading State -->
    <div
      v-if="loading"
      class="flex flex-col items-center justify-center p-16 text-center text-on-surface-variant gap-3"
    >
      <div
        class="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin"
      />
      <span class="font-data text-sm">{{ t('match.loading') }}</span>
    </div>

    <!-- Error State -->
    <div
      v-else-if="!match"
      class="p-8 rounded-2xl bg-surface-container-low border border-error/30 text-center text-error"
    >
      {{ matchError || t('match.notFound') }}
    </div>

    <!-- Main Match Container -->
    <template v-else>
      <div
        class="grid grid-cols-1 gap-5 items-stretch"
        :class="matchFinished ? 'xl:grid-cols-12' : 'grid-cols-1'"
      >
        <MatchScoreboardHeader
          :home-club-id="match.homeClubId"
          :away-club-id="match.awayClubId"
          :home-club-name="homeClubName"
          :away-club-name="awayClubName"
          :home-goal-events="homeGoalEvents"
          :away-goal-events="awayGoalEvents"
          :match-finished="matchFinished"
          :current-minute-formatted="currentMinuteFormatted"
          :current-period-label="currentPeriodLabel"
          :current-home-goals="currentHomeGoals"
          :current-away-goals="currentAwayGoals"
          :decision-lines="decisionLines"
          :stats="verticalStatsList"
          :player-name="playerName"
        />

        <MatchPressConferenceCard
          v-if="matchFinished && (!shootout || shootoutRevealed)"
          :press-resolved="!isLiveMatch || liveMatch.pressResolved"
          :question-text="pressQuestionText"
          :answers="pressAnswers"
          :selected-index="selectedPressIndex"
          :feedback-message="pressFeedbackMessage"
          @choose-response="choosePressResponse"
          @delegate="delegatePressToAssistant"
        />
      </div>

      <MatchPenaltyShootout
        v-if="matchFinished && shootout"
        :shootout="shootout"
        :home-club-id="match.homeClubId"
        :away-club-id="match.awayClubId"
        :home-club-name="homeClubName"
        :away-club-name="awayClubName"
        :player-name="playerName"
        @revealed="shootoutRevealed = true"
      />

      <!-- SIMULAÇÃO AO VIVO -->
      <div v-show="!matchFinished" class="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div class="xl:col-span-8 flex flex-col gap-4">
          <MatchLivePitch
            :formation="managedTactics?.formation || '4-3-3'"
            :style-label="activeTacticalStyleLabel"
            :passing-lines="layerPassingLines"
            :heat-map="layerHeatMap"
            :starters="startersOnPitch"
            :opponents="opponentTokens"
            :latest-event-text="latestEventText"
            :is-paused="liveMatch.isPaused"
            :speed-options="speedOptions"
            :active-duration="matchSettings.duration"
            :can-substitute="isLiveMatch && isManagedTeamInMatch"
            :has-fatigued-or-carded-player="hasFatiguedOrCardedPlayer"
            @toggle-passing-lines="layerPassingLines = !layerPassingLines"
            @toggle-heat-map="layerHeatMap = !layerHeatMap"
            @click-player="onPitchPlayerClick"
            @toggle-playback="toggleSimPlayback"
            @set-speed="setSimSpeed"
            @open-subs="openSubDrawer"
            @skip-to-end="skipToSummary"
          />
        </div>

        <MatchEventFeed
          :events="displayedEvents"
          :advice-text="tacticalAdviceText"
          :can-substitute="isLiveMatch && isManagedTeamInMatch"
          :get-event-headline="getEventHeadline"
          :describe-event="describeEvent"
          @open-subs="openSubDrawer"
        />
      </div>

      <!-- PÓS-JOGO -->
      <div v-show="matchFinished" class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div class="lg:col-span-4 flex flex-col gap-6">
          <MatchActionsSummaryCard
            :events="allEvents"
            :player-directory="playerDirectory"
            :home-club-id="match.homeClubId"
            :away-club-id="match.awayClubId"
            :home-club-name="homeClubName"
            :away-club-name="awayClubName"
          />
        </div>

        <MatchPostMatchSidebar
          :mvp="playerOfTheMatch"
          :user-club-won="userClubWon"
          :user-club-lost="userClubLost"
          :player-name="playerName"
          :team-name-for-player="teamNameForPlayer"
          @go-to-player="goToPlayer"
        />

        <MatchDisciplinaryCard
          :suspended-players="matchSuspendedPlayers"
          :injured-players="matchInjuredPlayers"
          :get-club-name="getClubName"
          class="lg:col-span-12"
        />
      </div>
    </template>

    <!-- GAVETA DE SUBSTITUIÇÃO -->
    <MatchSubstitutionDrawer
      v-if="showSubDrawer"
      :current-minute="currentMinute"
      :remaining-subs="remainingSubs"
      :formation="managedTactics?.formation || '4-3-3'"
      :formations="formations"
      :tactical-style="managedTactics?.style"
      :presets="tacticalPresets"
      :active-preset-id="activePresetId"
      :error="teamActionError"
      :pitch-players="pitchPlayersVertical"
      :substitutes="managedBenchIds"
      :selected-outgoing-id="selectedOutgoingId"
      :selected-incoming-id="selectedIncomingId"
      :impact="substitutionImpact"
      :player-name="playerName"
      :get-shirt-number="getPlayerShirtNumber"
      :get-position="getPlayerPosition"
      :get-condition="getPlayerCondition"
      @close="closeSubDrawer"
      @formation-change="onFormationChange"
      @apply-preset="applyPreset"
      @select-outgoing="(id) => (selectedOutgoingId = id)"
      @select-incoming="(id) => (selectedIncomingId = id)"
      @confirm="confirmSubstitution"
    />
  </div>
</template>

<script setup lang="ts">
import { onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import MatchActionsSummaryCard from '@/components/match/MatchActionsSummaryCard.vue'
import MatchDisciplinaryCard from '@/components/match/MatchDisciplinaryCard.vue'
import MatchScoreboardHeader from '@/components/match/MatchScoreboardHeader.vue'
import MatchPressConferenceCard from '@/components/match/MatchPressConferenceCard.vue'
import MatchPenaltyShootout from '@/components/match/MatchPenaltyShootout.vue'
import MatchLivePitch from '@/components/match/MatchLivePitch.vue'
import MatchEventFeed from '@/components/match/MatchEventFeed.vue'
import MatchPostMatchSidebar from '@/components/match/MatchPostMatchSidebar.vue'
import MatchSubstitutionDrawer from '@/components/match/MatchSubstitutionDrawer.vue'
import { useMatchLive } from '@/composables/useMatchLive'

const { t } = useI18n()

const {
  loading,
  match,
  matchError,
  isLiveMatch,
  showSubDrawer,
  teamActionError,
  selectedOutgoingId,
  selectedIncomingId,
  playerDirectory,
  allEvents,
  displayedEvents,
  matchFinished,
  shootout,
  shootoutRevealed,
  decisionLines,
  currentHomeGoals,
  currentAwayGoals,
  currentMinute,
  layerPassingLines,
  layerHeatMap,
  liveMatch,
  matchSettings,
  speedOptions,
  formations,
  tacticalPresets,
  opponentTokens,
  activePresetId,
  selectedPressIndex,
  pressFeedbackMessage,
  homeClubName,
  awayClubName,
  isManagedTeamInMatch,
  managedBenchIds,
  managedTactics,
  currentMinuteFormatted,
  currentPeriodLabel,
  homeGoalEvents,
  awayGoalEvents,
  latestEventText,
  activeTacticalStyleLabel,
  remainingSubs,
  hasFatiguedOrCardedPlayer,
  tacticalAdviceText,
  verticalStatsList,
  startersOnPitch,
  pitchPlayersVertical,
  substitutionImpact,
  playerOfTheMatch,
  userClubWon,
  userClubLost,
  pressQuestionText,
  pressAnswers,
  matchSuspendedPlayers,
  matchInjuredPlayers,
  playerName,
  getClubName,
  teamNameForPlayer,
  getPlayerShirtNumber,
  getPlayerPosition,
  getPlayerCondition,
  getEventHeadline,
  describeEvent,
  openSubDrawer,
  closeSubDrawer,
  onPitchPlayerClick,
  toggleSimPlayback,
  setSimSpeed,
  onFormationChange,
  applyPreset,
  confirmSubstitution,
  choosePressResponse,
  delegatePressToAssistant,
  goToPlayer,
  skipToSummary,
  loadMatch,
} = useMatchLive()

onMounted(loadMatch)
</script>

<style scoped>
::-webkit-scrollbar {
  width: 6px;
  height: 6px;
}
::-webkit-scrollbar-track {
  background: transparent;
}
::-webkit-scrollbar-thumb {
  background: var(--color-surface-container-highest, #303542);
  border-radius: 9999px;
}
::-webkit-scrollbar-thumb:hover {
  background: var(--color-outline-variant, #3b4a3d);
}
</style>
