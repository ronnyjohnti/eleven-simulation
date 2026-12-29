<template>
  <div v-if="labels.length" class="flex flex-wrap gap-2" role="status">
    <span
      v-for="label in labels"
      :key="label.text"
      class="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold"
      :class="
        label.isOut
          ? 'bg-error/15 text-error'
          : 'bg-tertiary-container/15 text-tertiary-container'
      "
    >
      <span class="material-symbols-outlined text-[16px]">
        {{ label.isOut ? 'warning' : 'style' }}
      </span>
      {{ label.text }}
    </span>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Competition, Player } from '@eleven/shared-types'
import { getDisciplineRules, getSuspension, isOneYellowFromBan } from '@eleven/simulation-engine'
import competitionsRepo from '@/db/repositories/competitionsRepo'
import { useCalendarStore } from '@/stores/useCalendarStore'

/** What keeps the player out of the next matches, or may do so. */
const props = defineProps<{ player: Player }>()

const { t } = useI18n()
const calendarStore = useCalendarStore()

const competitions = ref<Competition[]>([])
onMounted(async () => {
  competitions.value = await competitionsRepo.getCurrentSeason()
})

const outLabels = computed(() => {
  const { player } = props
  return [
    ...(player.injuryMatchesRemaining
      ? [t('squad.injuredForMatches', { count: player.injuryMatchesRemaining })]
      : []),
    ...competitions.value.flatMap((competition) => {
      const count = getSuspension(player, competition.id)
      return count > 0
        ? [t('squad.suspendedInCompetition', { competition: competition.name, count })]
        : []
    }),
  ]
})

const atRiskLabels = computed(() =>
  competitions.value.flatMap((competition) => {
    const nextMatch = calendarStore.upcomingMatches.find(
      (match) =>
        match.competitionId === competition.id &&
        (match.homeClubId === props.player.clubId || match.awayClubId === props.player.clubId),
    )
    if (!nextMatch) return []
    const rules = getDisciplineRules(competition.id, competition)
    if (!isOneYellowFromBan(props.player, competition.id, nextMatch.round, rules)) return []
    const count = props.player.discipline?.[competition.id]?.yellowCards ?? 0
    return [t('squad.oneYellowFromBanInCompetition', { competition: competition.name, count })]
  }),
)

const labels = computed(() => [
  ...outLabels.value.map((text) => ({ text, isOut: true })),
  ...atRiskLabels.value.map((text) => ({ text, isOut: false })),
])
</script>
