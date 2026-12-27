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

      <BracketTie
        v-for="tie in round.ties"
        :key="tie.decider.id"
        :tie="tie"
        :clubs="clubs"
        :own-club-id="ownClubId"
        @select="$emit('select', $event)"
      />

      <details v-if="round.byeClubIds.length > 0" class="text-xs text-on-surface-variant">
        <summary class="cursor-pointer">
          {{
            t(
              competition.entryPhases ? 'competitions.laterEntries' : 'competitions.byes',
              { count: round.byeClubIds.length },
              round.byeClubIds.length,
            )
          }}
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
      {{ t(rounds.length > 0 ? 'competitions.nextDraw' : 'competitions.noTies') }}
    </p>
  </div>
</template>

<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { Club, Competition, Match } from '@eleven/shared-types'
import ClubCrest from '@/components/app/ClubCrest.vue'
import BracketTie from './BracketTie.vue'
import type { CupRound } from '@/utils/fixtures'
import { formatGameDate } from '@/utils/gameText'

defineProps<{
  competition: Competition
  rounds: CupRound[]
  clubs: Record<string, Club>
  ownClubId: string
  roundLabel: (round: number) => string
}>()

defineEmits<{ select: [match: Match] }>()

const { t } = useI18n()
</script>
