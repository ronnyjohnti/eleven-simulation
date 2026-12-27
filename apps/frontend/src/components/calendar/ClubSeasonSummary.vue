<template>
  <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
    <KpiTile
      :label="t('calendar.summary.record')"
      icon="leaderboard"
      :value="t('calendar.summary.recordValue', record)"
      :hint="t('calendar.summary.played', { count: record.played }, record.played)"
    />
    <KpiTile
      :label="t('calendar.summary.goals')"
      icon="sports_soccer"
      :value="`${record.goalsFor} : ${record.goalsAgainst}`"
      :hint="t('calendar.summary.goalsHint')"
    />
    <KpiTile
      :label="t('calendar.summary.form')"
      icon="trending_up"
      :hint="t('calendar.summary.formHint')"
    >
      <FormGuide :outcomes="form" />
    </KpiTile>
    <KpiTile
      :label="t('calendar.nextMatch')"
      icon="event"
      :value="nextMatch ? (clubs[opponentId(nextMatch, clubId)]?.name ?? '—') : '—'"
      :hint="nextMatchHint"
    />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Club, Match } from '@eleven/shared-types'
import KpiTile from '@/components/app/KpiTile.vue'
import FormGuide from '@/components/fixtures/FormGuide.vue'
import {
  clubRecord,
  isHomeClub,
  matchOutcome,
  opponentId,
  recentMatches,
} from '@/utils/fixtures'
import { formatGameDate } from '@/utils/gameText'

const props = defineProps<{
  clubId: string
  /** Matches in date order. */
  matches: Match[]
  clubs: Record<string, Club>
}>()

const { t } = useI18n()

const record = computed(() => ({ ...clubRecord(props.matches, props.clubId) }))
const form = computed(() =>
  recentMatches(props.matches, props.clubId).flatMap(
    (match) => matchOutcome(match, props.clubId) ?? [],
  ),
)
const nextMatch = computed(() => props.matches.find((match) => match.status !== 'simulated'))
const nextMatchHint = computed(() => {
  if (!nextMatch.value) return t('calendar.summary.noNextMatch')
  const venue = isHomeClub(nextMatch.value, props.clubId) ? 'home' : 'away'
  return `${formatGameDate(nextMatch.value.date)} • ${t(`calendar.${venue}`)}`
})
</script>
