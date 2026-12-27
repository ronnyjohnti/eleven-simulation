<template>
  <div class="flex gap-4 overflow-x-auto pb-2 items-start">
    <section
      v-for="round in rounds"
      :key="round.number"
      class="w-[300px] shrink-0 bg-surface-container-low rounded-xl border border-outline-variant/15 shadow-sm p-3 flex flex-col gap-3"
    >
      <header class="flex items-baseline justify-between gap-2">
        <h2 class="font-headline-sm text-sm text-on-surface">{{ roundLabel(round.number) }}</h2>
        <span class="text-[11px] text-on-surface-variant">
          {{ round.matches[0] ? formatGameDate(round.matches[0].date) : '' }}
        </span>
      </header>

      <div
        v-for="match in round.matches"
        :key="match.id"
        class="rounded-lg bg-surface-container p-2 flex flex-col gap-1 border"
        :class="[
          involves(match) ? 'border-primary' : 'border-transparent',
          match.status === 'simulated' ? 'cursor-pointer hover:bg-surface-container-high' : '',
        ]"
        @click="match.status === 'simulated' && $emit('select', match)"
      >
        <div
          v-for="side in sidesOf(match)"
          :key="side.clubId"
          class="flex items-center gap-2 text-xs"
          :class="
            side.isOut ? 'text-on-surface-variant' : 'text-on-surface font-semibold'
          "
        >
          <ClubCrest :club="clubs[side.clubId]" :club-id="side.clubId" :size="20" />
          <RouterLink
            :to="{ name: 'club', params: { id: side.clubId } }"
            class="truncate flex-1 hover:text-primary"
            @click.stop
          >
            {{ clubs[side.clubId]?.name ?? side.clubId }}
          </RouterLink>
          <span v-if="side.penalties !== undefined" class="font-data-mono text-[10px]">
            ({{ side.penalties }})
          </span>
          <span class="font-data-mono text-sm">{{ side.goals ?? '–' }}</span>
        </div>
      </div>

      <details v-if="round.byeClubIds.length > 0" class="text-xs text-on-surface-variant">
        <summary class="cursor-pointer">
          {{ t('competitions.byes', { count: round.byeClubIds.length }, round.byeClubIds.length) }}
        </summary>
        <ul class="mt-2 flex flex-col gap-1.5">
          <li v-for="id in round.byeClubIds" :key="id">
            <RouterLink
              :to="{ name: 'club', params: { id } }"
              class="flex items-center gap-2 hover:text-primary"
            >
              <ClubCrest :club="clubs[id]" :club-id="id" :size="16" />
              {{ clubs[id]?.name ?? id }}
            </RouterLink>
          </li>
        </ul>
      </details>
    </section>

    <section
      v-if="competition.championId"
      class="w-[220px] shrink-0 rounded-xl border border-primary bg-primary/10 p-4 flex flex-col items-center gap-3 text-center"
    >
      <span class="material-symbols-outlined text-[28px] text-primary">emoji_events</span>
      <ClubCrest
        :club="clubs[competition.championId]"
        :club-id="competition.championId"
        :size="48"
      />
      <strong class="text-sm text-on-surface">
        {{
          t('competitions.champion', {
            club: clubs[competition.championId]?.name ?? competition.championId,
          })
        }}
      </strong>
    </section>
    <p v-else class="w-[220px] shrink-0 p-4 text-xs text-on-surface-variant">
      {{ t('competitions.nextDraw') }}
    </p>
  </div>
</template>

<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { Club, Competition, Match } from '@eleven/shared-types'
import ClubCrest from '@/components/app/ClubCrest.vue'
import { winnerId, type CupRound } from '@/utils/fixtures'
import { formatGameDate } from '@/utils/gameText'

const props = defineProps<{
  competition: Competition
  rounds: CupRound[]
  clubs: Record<string, Club>
  ownClubId: string
  roundLabel: (round: number) => string
}>()

defineEmits<{ select: [match: Match] }>()

const { t } = useI18n()

function involves(match: Match): boolean {
  return match.homeClubId === props.ownClubId || match.awayClubId === props.ownClubId
}

function sidesOf(match: Match) {
  const winner = winnerId(match)
  const { result } = match
  return [
    { clubId: match.homeClubId, goals: result?.homeGoals, penalties: result?.penalties?.home },
    { clubId: match.awayClubId, goals: result?.awayGoals, penalties: result?.penalties?.away },
  ].map((side) => ({ ...side, isOut: winner !== null && winner !== side.clubId }))
}
</script>
