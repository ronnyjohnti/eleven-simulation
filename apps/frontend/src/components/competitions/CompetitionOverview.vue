<template>
  <div class="flex flex-col gap-5">
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
      <KpiTile
        :label="t(champion ? 'competitions.championLabel' : isCup ? 'competitions.stage' : 'competitions.leader')"
        icon="emoji_events"
        :value="leaderValue"
        :hint="leaderHint"
      />
      <KpiTile
        :label="t('competitions.matchesLabel')"
        icon="event_available"
        :value="`${totals.played} / ${totals.total}`"
        :hint="t('competitions.matchesPlayed')"
      />
      <KpiTile
        :label="t('competitions.stats.goals')"
        icon="sports_soccer"
        :value="totals.goals"
        :hint="t('competitions.stats.perMatch', { value: totals.goalsPerMatch.toFixed(1) })"
      />
      <KpiTile
        :label="t('competitions.stats.cards')"
        icon="style"
        :value="totals.yellowCards + totals.redCards"
        :hint="
          t('competitions.stats.cardsDetail', {
            yellow: totals.yellowCards,
            red: totals.redCards,
          })
        "
      />
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
      <div class="flex flex-col gap-5 min-w-0">
        <SectionPanel v-if="!isCup" :title="t('standings.title')" icon="leaderboard">
          <template #action>
            <button
              type="button"
              class="text-xs text-secondary hover:underline cursor-pointer"
              @click="$emit('open-tab', 'table')"
            >
              {{ t('competitions.seeAll') }}
            </button>
          </template>
          <CompetitionTable
            compact
            :competition="competition"
            :matches="matches"
            :clubs="clubs"
            :zones="zones"
            :own-club-id="ownClubId"
          />
        </SectionPanel>

        <RankingCard
          v-for="ranking in playerRankings.slice(0, 2)"
          :key="ranking.id"
          :title="t(`competitions.stats.${ranking.id}`)"
          :icon="ranking.icon"
          :rows="ranking.rows"
          :clubs="clubs"
          :own-club-id="ownClubId"
        />
      </div>

      <div class="flex flex-col gap-5 min-w-0">
        <SectionPanel
          v-for="block in fixtureBlocks"
          :key="block.key"
          :title="`${t(`competitions.${block.key}`)} • ${roundLabel(block.step.round, block.step.matchday)}`"
          :icon="block.icon"
        >
          <template #action>
            <button
              type="button"
              class="text-xs text-secondary hover:underline cursor-pointer whitespace-nowrap"
              @click="$emit('open-tab', isCup && block.step.matchday === undefined ? 'bracket' : 'fixtures')"
            >
              {{ t('competitions.seeAll') }}
            </button>
          </template>
          <div class="flex flex-col">
            <FixtureRow
              v-for="match in block.step.matches"
              :key="match.id"
              :match="match"
              :clubs="clubs"
              :own-club-id="ownClubId"
              @select="$emit('select', $event)"
            />
          </div>
        </SectionPanel>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Club, Competition, Match, Player } from '@eleven/shared-types'
import type { StandingZones } from '@/composables/useCompetitionCenter'
import { useCompetitionRankings } from '@/composables/useCompetitionRankings'
import KpiTile from '@/components/app/KpiTile.vue'
import FixtureRow from '@/components/fixtures/FixtureRow.vue'
import SectionPanel from '@/components/app/SectionPanel.vue'
import CompetitionTable from './CompetitionTable.vue'
import RankingCard from './RankingCard.vue'
import { competitionTotals, standingsBySide } from '@/utils/competitionStats'
import { currentStepIndex, matchSteps } from '@/utils/fixtures'

const props = defineProps<{
  competition: Competition
  matches: Match[]
  clubs: Record<string, Club>
  players: Map<string, Player>
  zones: StandingZones
  ownClubId: string
  /** Champion of a finished competition. */
  champion: string | null
  roundLabel: (round: number, matchday?: number) => string
}>()

defineEmits<{ select: [match: Match]; 'open-tab': [tab: 'table' | 'fixtures' | 'bracket'] }>()

const { t } = useI18n()

const isCup = computed(() => props.competition.type === 'cup')
const totals = computed(() => competitionTotals(props.matches))
const steps = computed(() => matchSteps(props.matches))
const currentStep = computed(() => currentStepIndex(steps.value))
const leader = computed(() =>
  isCup.value ? undefined : standingsBySide(props.competition, props.matches, 'all')[0],
)
const clubName = (id: string) => props.clubs[id]?.name ?? id

const leaderValue = computed(() => {
  if (props.champion) return clubName(props.champion)
  if (isCup.value) {
    const step = steps.value[currentStep.value]
    return step ? props.roundLabel(step.round, step.matchday) : '—'
  }
  return leader.value?.played ? clubName(leader.value.clubId) : '—'
})
const leaderHint = computed(() => {
  if (leader.value?.played) {
    return t('competitions.points', { count: leader.value.points }, leader.value.points)
  }
  return t('competitions.clubCount', { count: props.competition.clubIds.length })
})

/** The round being played, and the results of the one before. */
const fixtureBlocks = computed(() => {
  const current = steps.value[currentStep.value]
  if (!current) return []
  const isOver = current.matches.every((match) => match.status === 'simulated')
  const latest = isOver ? current : steps.value[currentStep.value - 1]
  return [
    ...(isOver ? [] : [{ key: 'currentRound', icon: 'event', step: current }]),
    ...(latest ? [{ key: 'latestResults', icon: 'scoreboard', step: latest }] : []),
  ]
})

const { playerRankings } = useCompetitionRankings(() => ({
  matches: props.matches,
  clubIds: props.competition.clubIds,
  clubs: props.clubs,
  players: props.players,
}))
</script>
