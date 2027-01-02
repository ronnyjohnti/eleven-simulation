<template>
  <div class="match-command-engine flex flex-col gap-5"
    :class="matchFinished ? 'max-w-[1600px] mx-auto pb-16' : ''">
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
    <MatchLiveScreen
      v-else-if="!matchFinished"
      :match="match"
      :home-club="homeClub"
      :away-club="awayClub"
      :home-club-name="homeClubName"
      :away-club-name="awayClubName"
      :home-goals="currentHomeGoals"
      :away-goals="currentAwayGoals"
      :events="displayedEvents"
      :minute="currentMinuteFormatted"
      :period="breakLabel || currentPeriodLabel"
      :decision-lines="decisionLines"
      :stats="verticalStatsList"
      :advice="canChangeTeam ? tacticalAdviceText : ''"
      :latest-event-text="latestEventText"
      :is-managed-away="isManagedAway"
      :managed-rows="managedRows"
      :opponent-rows="opponentRows"
      :managed-tokens="managedTokens"
      :opponent-tokens="opponentTokens"
      :is-live="isLiveMatch"
      :is-paused="isLiveMatch && liveMatch.isPaused"
      :duration="matchSettings.duration"
      :can-change="canChangeTeam"
      :error="isLiveMatch ? liveMatch.error : ''"
      :player-name="playerName"
      :describe-event="describeEvent"
      @toggle-playback="toggleSimPlayback"
      @set-speed="setSimSpeed"
      @open-tactics="openTactics"
      @skip-to-end="skipToSummary"
      @leave="leaveReplay"
    />

    <template v-else>
      <div class="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        <MatchScoreboardHeader
          :home-club-id="match.homeClubId"
          :away-club-id="match.awayClubId"
          :home-club="homeClub"
          :away-club="awayClub"
          :home-club-name="homeClubName"
          :away-club-name="awayClubName"
          :home-goal-events="homeGoalEvents"
          :away-goal-events="awayGoalEvents"
          :current-minute-formatted="currentMinuteFormatted"
          :current-period-label="currentPeriodLabel"
          :current-home-goals="currentHomeGoals"
          :current-away-goals="currentAwayGoals"
          :decision-lines="decisionLines"
          :stats="verticalStatsList"
          :player-name="playerName"
        />

        <MatchPressConferenceCard
          v-if="!shootout || shootoutRevealed"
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
        v-if="shootout"
        :shootout="shootout"
        :home-club-id="match.homeClubId"
        :away-club-id="match.awayClubId"
        :home-club-name="homeClubName"
        :away-club-name="awayClubName"
        :player-name="playerName"
        @revealed="shootoutRevealed = true"
      />

      <!-- PÓS-JOGO -->
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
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

    <MatchTacticsWindow
      v-if="isTacticsOpen && managedTactics && liveMatch.changesLeft"
      :title="breakLabel || t('match.tacticsWindow.title')"
      :minute="currentMinuteFormatted"
      :tactics="managedTactics"
      :players="playerDirectory"
      :rows="managedRows"
      :sent-off-ids="sentOffIds"
      :changes-left="liveMatch.changesLeft"
      :player-name="playerName"
      :initial-player-id="tacticsPlayerId"
      :error="tacticsError"
      @close="closeTactics"
      @confirm="confirmTactics"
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
import MatchLiveScreen from '@/components/match/MatchLiveScreen.vue'
import MatchPostMatchSidebar from '@/components/match/MatchPostMatchSidebar.vue'
import MatchTacticsWindow from '@/components/match/MatchTacticsWindow.vue'
import { useMatchLive } from '@/composables/useMatchLive'

const { t } = useI18n()

const {
  loading,
  match,
  matchError,
  isLiveMatch,
  homeClub,
  awayClub,
  teams,
  isTacticsOpen,
  tacticsError,
  tacticsPlayerId,
  canChangeTeam,
  breakLabel,
  openTactics,
  closeTactics,
  confirmTactics,
  playerDirectory,
  allEvents,
  displayedEvents,
  matchFinished,
  shootout,
  shootoutRevealed,
  decisionLines,
  currentHomeGoals,
  currentAwayGoals,
  liveMatch,
  matchSettings,
  selectedPressIndex,
  pressFeedbackMessage,
  homeClubName,
  awayClubName,
  currentMinuteFormatted,
  currentPeriodLabel,
  homeGoalEvents,
  awayGoalEvents,
  latestEventText,
  tacticalAdviceText,
  verticalStatsList,
  playerOfTheMatch,
  pressQuestionText,
  pressAnswers,
  matchSuspendedPlayers,
  matchInjuredPlayers,
  playerName,
  getClubName,
  teamNameForPlayer,
  describeEvent,
  toggleSimPlayback,
  setSimSpeed,
  choosePressResponse,
  delegatePressToAssistant,
  goToPlayer,
  leaveReplay,
  skipToSummary,
  loadMatch,
} = useMatchLive()
const {
  isManagedAway,
  managedTactics,
  managedRows,
  opponentRows,
  managedTokens,
  opponentTokens,
  sentOffIds,
} = teams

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
