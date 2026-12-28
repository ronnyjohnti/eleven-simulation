<template>
  <section
    class="relative overflow-hidden rounded-2xl bg-surface-container-low border border-outline-variant/15 p-5 lg:p-6 shadow-xl flex flex-col justify-between"
    :class="matchFinished ? 'xl:col-span-7' : 'w-full'"
  >
    <div
      class="absolute -right-24 -top-24 w-96 h-96 rounded-full bg-primary/5 blur-3xl pointer-events-none"
    />
    <div
      class="absolute -left-24 -bottom-24 w-96 h-96 rounded-full bg-secondary/5 blur-3xl pointer-events-none"
    />

    <!-- Linha Superior do Placar: Clubes, Placar e Cronômetro -->
    <div class="relative z-10 flex flex-col sm:flex-row items-center justify-between gap-4">
      <!-- CLUBE MANDANTE -->
      <div
        class="flex items-center gap-3.5 w-full sm:flex-1 sm:basis-0 justify-start min-w-0"
        :class="{ 'xl:flex-col xl:items-start 2xl:flex-row 2xl:items-center': matchFinished }"
      >
        <div
          class="w-14 h-14 rounded-2xl bg-surface-container-high border border-outline-variant/20 flex items-center justify-center shadow-md shrink-0 p-1.5"
        >
          <ClubCrest :club-id="homeClubId" :size="42" />
        </div>
        <div class="flex flex-col min-w-0">
          <div class="flex flex-col items-start gap-1">
            <span
              class="font-headline text-base lg:text-lg font-bold text-on-surface leading-tight line-clamp-3"
            >
              {{ homeClubName }}
            </span>
            <span
              class="px-1.5 py-0.2 rounded bg-surface-container-highest text-on-surface-variant font-data text-[9px] uppercase font-bold"
            >
              {{ t('match.homeBadge') }}
            </span>
          </div>
          <div v-if="homeGoalEvents.length" class="flex flex-wrap items-center gap-1 mt-1">
            <span class="material-symbols-outlined text-[13px] text-tertiary-container">
              sports_soccer
            </span>
            <span
              v-for="(g, idx) in homeGoalEvents"
              :key="idx"
              class="font-data text-[10px] text-tertiary-container"
            >
              {{ g.playerId ? playerName(g.playerId) : '—' }} {{ g.minute }}'{{
                idx < homeGoalEvents.length - 1 ? ',' : ''
              }}
            </span>
          </div>
        </div>
      </div>

      <!-- PLACAR CENTRAL & CRONÔMETRO -->
      <div
        class="flex flex-col items-center justify-center px-5 py-2 rounded-2xl bg-surface-container-lowest/80 backdrop-blur-md border border-outline-variant/20 shadow-2xl shrink-0"
      >
        <div class="flex items-center gap-2 mb-0.5">
          <span
            class="w-2 h-2 rounded-full"
            :class="matchFinished ? 'bg-outline' : 'bg-error animate-ping'"
          />
          <span
            class="font-headline text-[10px] font-bold uppercase tracking-wider"
            :class="matchFinished ? 'text-on-surface-variant' : 'text-error'"
          >
            {{ matchFinished ? t('match.fulltime') : t('match.live') }}
          </span>
          <span class="text-outline text-[10px]">•</span>
          <span class="font-data text-xs text-primary font-bold">
            {{ matchFinished ? "90'" : currentMinuteFormatted }}
          </span>
        </div>

        <div class="flex items-center gap-3 sm:gap-4">
          <span class="font-display text-3xl sm:text-4xl font-bold text-on-surface">
            {{ currentHomeGoals }}
          </span>
          <span class="font-headline text-2xl text-outline font-bold">:</span>
          <span class="font-display text-3xl sm:text-4xl font-bold text-primary">
            {{ currentAwayGoals }}
          </span>
        </div>

        <span
          class="px-2 py-0.5 mt-1 rounded bg-surface-container-high font-data text-[9px] text-secondary font-bold uppercase tracking-wider"
        >
          {{ currentPeriodLabel }}
        </span>
        <span
          v-for="line in decisionLines"
          :key="line"
          class="mt-1 text-xs font-bold text-on-surface text-center"
          data-testid="cup-decision"
        >
          {{ line }}
        </span>
      </div>

      <!-- CLUBE VISITANTE -->
      <div
        class="flex items-center gap-3.5 w-full sm:flex-1 sm:basis-0 justify-end text-right min-w-0"
        :class="{ 'xl:flex-col-reverse xl:items-end 2xl:flex-row 2xl:items-center': matchFinished }"
      >
        <div class="flex flex-col items-end min-w-0">
          <div class="flex flex-col-reverse items-end gap-1">
            <span
              class="px-1.5 py-0.2 rounded bg-primary/20 text-primary font-data text-[9px] uppercase font-bold"
            >
              {{ t('match.awayBadge') }}
            </span>
            <span
              class="font-headline text-base lg:text-lg font-bold text-on-surface leading-tight line-clamp-3"
            >
              {{ awayClubName }}
            </span>
          </div>
          <div
            v-if="awayGoalEvents.length"
            class="flex flex-wrap items-center gap-1 mt-1 justify-end"
          >
            <span class="material-symbols-outlined text-[13px] text-primary">sports_soccer</span>
            <span
              v-for="(g, idx) in awayGoalEvents"
              :key="idx"
              class="font-data text-[10px] text-primary"
            >
              {{ g.playerId ? playerName(g.playerId) : '—' }} {{ g.minute }}'{{
                idx < awayGoalEvents.length - 1 ? ',' : ''
              }}
            </span>
          </div>
        </div>
        <div
          class="w-14 h-14 rounded-2xl bg-surface-container-high border border-outline-variant/20 flex items-center justify-center shadow-md shrink-0 p-1.5"
        >
          <ClubCrest :club-id="awayClubId" :size="42" />
        </div>
      </div>
    </div>

    <!-- ESTATÍSTICAS VERTICAIS DO JOGO EM BARRAS COMPARATIVAS -->
    <div class="mt-4 pt-3 border-t border-outline-variant/15 flex flex-col gap-2">
      <div
        class="flex items-center justify-between font-data text-[10px] text-outline uppercase font-bold px-1 mb-0.5"
      >
        <span>{{ homeClubName }}</span>
        <span>{{ t('match.matchStats') }}</span>
        <span>{{ awayClubName }}</span>
      </div>

      <div
        v-for="st in stats"
        :key="st.key"
        class="flex items-center justify-between gap-3 text-xs py-0.5"
      >
        <span class="w-20 text-right whitespace-nowrap font-data text-xs font-bold text-on-surface shrink-0">
          {{ st.homeDisplay }}
        </span>

        <div class="flex-1 flex items-center gap-2 min-w-0">
          <div
            class="flex-1 h-1.5 bg-surface-container-highest rounded-full overflow-hidden flex justify-end"
          >
            <div
              class="h-full bg-tertiary-container rounded-full transition-all duration-300"
              :style="{ width: `${st.barHomePct}%` }"
            />
          </div>

          <span
            class="font-data text-[10px] text-outline font-semibold text-center whitespace-nowrap min-w-[85px] sm:min-w-[100px] shrink-0 uppercase tracking-wider"
          >
            {{ st.label }}
          </span>

          <div
            class="flex-1 h-1.5 bg-surface-container-highest rounded-full overflow-hidden flex justify-start"
          >
            <div
              class="h-full bg-primary rounded-full transition-all duration-300"
              :style="{ width: `${st.barAwayPct}%` }"
            />
          </div>
        </div>

        <span class="w-20 text-left whitespace-nowrap font-data text-xs font-bold text-primary shrink-0">
          {{ st.awayDisplay }}
        </span>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { MatchEvent } from '@eleven/shared-types'
import ClubCrest from '@/components/app/ClubCrest.vue'

export interface VerticalStatItem {
  key: string
  label: string
  homeDisplay: string
  awayDisplay: string
  barHomePct: number
  barAwayPct: number
}

defineProps<{
  homeClubId: string
  awayClubId: string
  homeClubName: string
  awayClubName: string
  homeGoalEvents: MatchEvent[]
  awayGoalEvents: MatchEvent[]
  matchFinished: boolean
  currentMinuteFormatted: string
  currentPeriodLabel: string
  currentHomeGoals: number
  currentAwayGoals: number
  /** Aggregate, penalties and who goes through, in a cup. */
  decisionLines: string[]
  stats: VerticalStatItem[]
  playerName: (playerId: string) => string
}>()

const { t } = useI18n()
</script>
