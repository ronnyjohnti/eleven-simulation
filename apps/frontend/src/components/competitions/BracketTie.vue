<template>
  <div
    class="rounded-lg bg-surface-container p-2 flex flex-col gap-1 border"
    :class="[
      isOwn ? 'border-primary' : 'border-transparent',
      latestMatch ? 'cursor-pointer hover:bg-surface-container-high' : '',
    ]"
    @click="latestMatch && $emit('select', latestMatch)"
  >
    <div
      v-for="side in sides"
      :key="side.clubId"
      class="flex items-center gap-2 text-xs"
      :class="side.isOut ? 'text-on-surface-variant' : 'text-on-surface font-semibold'"
    >
      <ClubCrest :club="clubs[side.clubId]" :club-id="side.clubId" :size="20" />
      <RouterLink
        :to="{ name: 'club', params: { id: side.clubId } }"
        class="truncate flex-1 hover:text-primary"
        @click.stop
      >
        {{ clubs[side.clubId]?.name ?? side.clubId }}
      </RouterLink>
      <span
        v-for="leg in side.legs"
        :key="leg.key"
        class="font-data-mono text-[11px] font-normal text-on-surface-variant"
        :title="t(`competitions.legs.${leg.key}`)"
      >
        {{ leg.goals ?? '–' }}
      </span>
      <span
        class="font-data-mono text-sm"
        :title="tie.firstLeg ? t('competitions.aggregate') : undefined"
      >
        {{ side.goals ?? '–' }}
      </span>
      <span v-if="side.penalties !== undefined" class="font-data-mono text-[10px]">
        ({{ side.penalties }})
      </span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { Club, Match } from '@eleven/shared-types'
import ClubCrest from '@/components/app/ClubCrest.vue'
import type { CupTie } from '@/utils/fixtures'

const props = defineProps<{
  tie: CupTie
  clubs: Record<string, Club>
  ownClubId: string
}>()

defineEmits<{ select: [match: Match] }>()

const { t } = useI18n()

const goalsOf = (match: Match, clubId: string): number | undefined =>
  match.homeClubId === clubId ? match.result?.homeGoals : match.result?.awayGoals

/** The last leg played, whose details open with a click. */
const latestMatch = computed(() =>
  [props.tie.decider, props.tie.firstLeg].find((match) => match?.status === 'simulated'),
)

/** Who hosts the first match comes first, and stays there for the second leg. */
const sides = computed(() => {
  const { decider, firstLeg, winnerId } = props.tie
  const opening = firstLeg ?? decider
  return [opening.homeClubId, opening.awayClubId].map((clubId) => {
    const legs = firstLeg
      ? [
          { key: 'first', goals: goalsOf(firstLeg, clubId) },
          { key: 'second', goals: goalsOf(decider, clubId) },
        ]
      : []
    const played = (firstLeg ? legs.map(({ goals }) => goals) : [goalsOf(decider, clubId)]).filter(
      (goals) => goals !== undefined,
    )
    const penalties = decider.result?.penalties
    return {
      clubId,
      legs,
      goals: played.length > 0 ? played.reduce((sum, goals) => sum + goals, 0) : undefined,
      penalties: decider.homeClubId === clubId ? penalties?.home : penalties?.away,
      isOut: winnerId !== null && winnerId !== clubId,
    }
  })
})
const isOwn = computed(() => sides.value.some(({ clubId }) => clubId === props.ownClubId))
</script>
