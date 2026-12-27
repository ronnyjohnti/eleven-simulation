<template>
  <div class="flex flex-col gap-5">
    <CompetitionPanel :title="t('competitions.stats.results')" icon="donut_small">
      <div class="flex h-3 rounded-full overflow-hidden bg-surface-container-highest">
        <div
          v-for="part in resultSplit"
          :key="part.key"
          :class="part.color"
          :style="{ width: `${part.pct}%` }"
        />
      </div>
      <ul class="flex flex-wrap gap-x-6 gap-y-1 text-xs text-on-surface">
        <li v-for="part in resultSplit" :key="part.key" class="flex items-center gap-2">
          <span class="w-2.5 h-2.5 rounded-full" :class="part.color" />
          {{ t(`competitions.stats.${part.key}`) }}
          <strong class="font-data-mono">{{ part.pct }}%</strong>
        </li>
      </ul>
    </CompetitionPanel>

    <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <CompetitionPanel
        v-for="record in records"
        :key="record.key"
        :title="t(`competitions.stats.${record.key}`)"
        :icon="record.icon"
      >
        <FixtureRow
          :match="record.match"
          :clubs="clubs"
          :own-club-id="ownClubId"
          @select="$emit('select', $event)"
        />
        <p class="text-center text-xs text-on-surface-variant">
          {{ roundLabel(record.match.round) }} • {{ formatGameDate(record.match.date) }}
        </p>
      </CompetitionPanel>
    </div>

    <template
      v-for="group in [
        { key: 'playersTitle', rankings: playerRankings },
        { key: 'clubsTitle', rankings: clubRankings },
      ]"
      :key="group.key"
    >
      <h2 class="font-headline-md text-lg text-on-surface">
        {{ t(`competitions.stats.${group.key}`) }}
      </h2>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
        <RankingCard
          v-for="ranking in group.rankings"
          :key="ranking.id"
          :title="t(`competitions.stats.${ranking.id}`)"
          :icon="ranking.icon"
          :rows="ranking.rows"
          :clubs="clubs"
          :own-club-id="ownClubId"
        />
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Club, Competition, Match, Player } from '@eleven/shared-types'
import FixtureRow from '@/components/fixtures/FixtureRow.vue'
import CompetitionPanel from './CompetitionPanel.vue'
import RankingCard from './RankingCard.vue'
import { useCompetitionRankings } from '@/composables/useCompetitionRankings'
import { competitionTotals } from '@/utils/competitionStats'
import { formatGameDate } from '@/utils/gameText'

const props = defineProps<{
  competition: Competition
  matches: Match[]
  clubs: Record<string, Club>
  players: Map<string, Player>
  ownClubId: string
  roundLabel: (round: number) => string
}>()

defineEmits<{ select: [match: Match] }>()

const { t } = useI18n()

const totals = computed(() => competitionTotals(props.matches))
const resultSplit = computed(() => [
  { key: 'homeWins', pct: totals.value.homeWinPct, color: 'bg-primary' },
  { key: 'draws', pct: totals.value.drawPct, color: 'bg-outline' },
  { key: 'awayWins', pct: totals.value.awayWinPct, color: 'bg-secondary' },
])
const records = computed(() =>
  [
    { key: 'biggestWin', icon: 'local_fire_department', match: totals.value.biggestWin },
    { key: 'mostGoals', icon: 'scoreboard', match: totals.value.mostGoals },
  ].flatMap(({ match, ...record }) => (match ? [{ ...record, match }] : [])),
)

const { playerRankings, clubRankings } = useCompetitionRankings(() => ({
  matches: props.matches,
  clubIds: props.competition.clubIds,
  clubs: props.clubs,
  players: props.players,
}))
</script>
