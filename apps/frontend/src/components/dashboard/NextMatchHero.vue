<template>
  <section class="grid grid-cols-1 lg:grid-cols-12 gap-5" data-testid="hero-match">
    <!-- Main Match Banner (8 cols) -->
    <div
      class="lg:col-span-8 bg-surface-container-lowest rounded-xl p-5 lg:p-6 relative overflow-hidden flex flex-col justify-between shadow-lg border border-outline-variant/15"
    >
      <div
        class="absolute -right-24 -top-24 w-72 h-72 bg-primary/5 rounded-full blur-3xl pointer-events-none"
      />

      <template v-if="match">
        <!-- Top Meta Row -->
        <div class="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-outline-variant/15">
          <div class="flex flex-wrap items-center gap-2.5">
            <span
              class="px-2.5 py-0.5 rounded-full bg-surface-container-high text-primary bg-secondary font-label-xs text-[11px] font-semibold uppercase tracking-wider"
            >
              {{ competitionName || t('dashboard.nextMatch.competitionFallback') }}
            </span>
            <span class="font-label-xs text-xs text-outline">•</span>
            <span class="font-label-md text-xs text-on-surface-variant">
              {{ roundLabel || t('dashboard.nextMatch.round', { round: match.round ?? 1 }) }}
            </span>
            <span class="font-label-xs text-xs text-outline">•</span>
            <span class="font-data-mono text-xs text-on-surface-variant capitalize">
              {{ kickoffLabel }}
            </span>
          </div>
          <div class="flex items-center gap-3 text-on-surface-variant font-label-xs text-xs">
            <span class="flex items-center gap-1">
              <span class="material-symbols-outlined text-[15px] text-primary">stadium</span>
              {{ stadiumName }}
            </span>
          </div>
        </div>

        <!-- Club Duel Centerpiece -->
        <div class="py-5 flex flex-col md:flex-row items-center justify-between">
          <!-- Home Club -->
          <RouterLink
            v-if="homeClub"
            :to="{ name: 'club', params: { id: homeClub.id } }"
            class="flex items-center gap-4 flex-1 w-full sm:w-auto justify-center sm:justify-start group"
          >
            <div class="relative shrink-0">
              <ClubCrest :club="homeClub" :club-id="homeClub.id" :size="64" />
              <span
                v-if="homeClub.id === playerClubId"
                class="absolute -bottom-1 -right-1 px-1.5 py-0.5 rounded bg-primary text-on-primary font-label-xs text-[9px] font-bold uppercase"
              >
                {{ t('dashboard.nextMatch.you') }}
              </span>
            </div>
            <div class="flex flex-col min-w-0">
              <span
                class="font-headline-md text-lg lg:text-xl text-on-surface group-hover:text-primary transition-colors truncate"
              >
                {{ homeClub.name }}
              </span>
              <span class="font-label-xs text-xs text-on-surface-variant">
                {{ homeRankLabel }} • {{ t('dashboard.nextMatch.home') }}
              </span>
              <div v-if="homeForm.length" class="flex items-center gap-1 mt-1.5">
                <span
                  v-for="(res, i) in homeForm"
                  :key="i"
                  class="w-4 h-4 rounded-sm font-label-xs text-[9px] flex items-center justify-center font-bold"
                  :class="formBadgeClass(res)"
                >
                  {{ t(formLabelKey[res]) }}
                </span>
              </div>
            </div>
          </RouterLink>

          <!-- VS & Countdown -->
          <div class="flex flex-col items-center px-3 shrink-0">
            <div class="font-display-lg text-2xl lg:text-3xl font-bold text-outline tracking-tight">
              {{ t('dashboard.nextMatch.vs') }}
            </div>
            <span
              class="mt-1 px-2.5 py-0.5 rounded-full bg-tertiary-container/15 text-tertiary-container font-data-mono text-[11px] font-bold"
            >
              {{ countdownLabel }}
            </span>
          </div>

          <!-- Away Club -->
          <RouterLink
            v-if="awayClub"
            :to="{ name: 'club', params: { id: awayClub.id } }"
            class="flex items-end gap-4 flex-1 w-full sm:w-auto justify-center md:justify-start sm:flex-row-reverse text-center sm:text-right group"
          >
            <div class="relative shrink-0">
              <ClubCrest :club="awayClub" :club-id="awayClub.id" :size="64" />
              <span
                v-if="awayClub.id === playerClubId"
                class="absolute -bottom-1 -right-1 px-1.5 py-0.5 rounded bg-primary text-on-primary font-label-xs text-[9px] font-bold uppercase"
              >
                {{ t('dashboard.nextMatch.you') }}
              </span>
            </div>
            <div class="flex flex-col min-w-0 sm:items-end">
              <span
                class="font-headline-md text-lg lg:text-xl text-on-surface group-hover:text-secondary transition-colors truncate"
              >
                {{ awayClub.name }}
              </span>
              <span class="font-label-xs text-xs text-on-surface-variant">
                {{ awayRankLabel }} • {{ t('dashboard.nextMatch.away') }}
              </span>
              <div v-if="awayForm.length" class="flex items-center gap-1 mt-1.5">
                <span
                  v-for="(res, i) in awayForm"
                  :key="i"
                  class="w-4 h-4 rounded-sm font-label-xs text-[9px] flex items-center justify-center font-bold"
                  :class="formBadgeClass(res)"
                >
                  {{ t(formLabelKey[res]) }}
                </span>
              </div>
            </div>
          </RouterLink>
        </div>

        <!-- Win Probability Analytical Bar -->
        <div class="pt-3 space-y-2">
          <div class="flex items-center justify-between font-label-xs text-[11px]">
            <span class="text-primary font-semibold">
              {{ t('dashboard.nextMatch.homeWinProb', { club: homeClub?.shortName || homeClub?.name || t('dashboard.nextMatch.home'), pct: probabilities.home }) }}
            </span>
            <span class="text-on-surface-variant">{{ t('dashboard.nextMatch.drawProb', { pct: probabilities.draw }) }}</span>
            <span class="text-secondary font-semibold">
              {{ t('dashboard.nextMatch.awayWinProb', { club: awayClub?.shortName || awayClub?.name || t('dashboard.nextMatch.away'), pct: probabilities.away }) }}
            </span>
          </div>
          <div
            class="h-2 w-full rounded-full overflow-hidden win-prob-bar"
            :style="{
              '--home-pct': `${probabilities.home}%`,
              '--draw-end': `${probabilities.home + probabilities.draw}%`,
            }"
          />
        </div>
      </template>

      <div v-else class="py-10 flex flex-col items-center justify-center text-center gap-2">
        <span class="material-symbols-outlined text-4xl text-outline">event_available</span>
        <p class="font-headline-sm text-base text-on-surface">{{ t('dashboard.nextMatch.noMatch') }}</p>
        <p class="font-body-sm text-xs text-on-surface-variant">
          {{ t('dashboard.nextMatch.noMatchDesc') }}
        </p>
      </div>
    </div>

    <!-- Pre-Match Briefing / Coletiva Pré-Jogo (4 cols) -->
    <div
      class="lg:col-span-4 bg-surface-container rounded-xl p-5 lg:p-6 flex flex-col justify-between border border-outline-variant/15"
    >
      <div class="space-y-3">
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-2">
            <span class="material-symbols-outlined text-primary text-[20px]">record_voice_over</span>
            <span class="font-label-xs text-[11px] uppercase tracking-wider text-primary font-bold">
              {{ pressMessage ? t('dashboard.nextMatch.pressConference') : t('dashboard.nextMatch.preMatchAnalysis') }}
            </span>
          </div>
          <span
            v-if="pressMessage && !pressMessage.read"
            class="px-2 py-0.5 rounded bg-primary/15 text-primary font-label-xs text-[10px] font-bold"
          >
            {{ t('dashboard.nextMatch.newBadge') }}
          </span>
        </div>

        <h3 class="font-headline-sm text-base lg:text-lg text-on-surface leading-snug">
          {{ briefingTitle }}
        </h3>
        <p class="font-body-sm text-xs lg:text-sm text-on-surface-variant line-clamp-3">
          {{ briefingText }}
        </p>
      </div>

      <div class="pt-4 mt-4 border-t border-outline-variant/15 flex items-center gap-2.5">
        <button
          v-if="pressMessage"
          type="button"
          class="flex-1 py-2.5 px-3 rounded-lg bg-surface-container-highest hover:bg-surface-bright text-on-surface font-label-md text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
          @click="$emit('open-press', pressMessage)"
        >
          <span class="material-symbols-outlined text-[16px]">mic</span>
          {{ t('dashboard.nextMatch.attendPress') }}
        </button>
        <RouterLink
          :to="{ name: 'tactics' }"
          class="flex-1 py-2.5 px-3 rounded-lg bg-primary/15 hover:bg-primary/25 text-primary border border-primary/25 font-label-md text-xs font-semibold transition-colors flex items-center justify-center gap-1.5"
        >
          <span class="material-symbols-outlined text-[16px]">schema</span>
          {{ t('dashboard.nextMatch.adjustPlan') }}
        </RouterLink>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { Club, InboxMessage, Match } from '@eleven/shared-types'
import { messageBody, messageSubtitle, messageTitle } from '@/utils/gameText'
import ClubCrest from '@/components/app/ClubCrest.vue'

interface Props {
  match: Match | null
  homeClub: Club | null
  awayClub: Club | null
  playerClubId?: string | null
  competitionName?: string
  /** Name of the phase, in a cup. */
  roundLabel?: string
  homeRank?: number | null
  homePoints?: number | null
  awayRank?: number | null
  awayPoints?: number | null
  homeForm?: Array<'V' | 'E' | 'D'>
  awayForm?: Array<'V' | 'E' | 'D'>
  pressMessage?: InboxMessage | null
  currentDate?: string
}

const props = withDefaults(defineProps<Props>(), {
  homeForm: () => [],
  awayForm: () => [],
  pressMessage: null,
})

defineEmits<{
  (e: 'open-press', msg: InboxMessage): void
}>()

const { t, locale } = useI18n()

const stadiumName = computed(() => props.homeClub?.stadium?.name ?? t('dashboard.nextMatch.mainStadium'))

const kickoffLabel = computed(() => {
  if (!props.match) return ''
  const d = new Date(props.match.date)
  if (Number.isNaN(d.getTime())) return props.match.date
  return d.toLocaleDateString(locale.value, {
    timeZone: 'UTC',
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
})

const countdownLabel = computed(() => {
  if (!props.match || !props.currentDate) return t('dashboard.nextMatch.soon')
  const diffMs = new Date(props.match.date).getTime() - new Date(props.currentDate).getTime()
  const days = Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)))
  if (days === 0) return t('dashboard.nextMatch.today')
  if (days === 1) return t('dashboard.nextMatch.tomorrow')
  return t('dashboard.nextMatch.inDays', { days })
})

const homeRankLabel = computed(() => {
  if (!props.homeRank) return t('dashboard.nextMatch.league')
  return t('dashboard.nextMatch.rankPoints', { rank: props.homeRank, points: props.homePoints ?? 0 })
})

const awayRankLabel = computed(() => {
  if (!props.awayRank) return t('dashboard.nextMatch.league')
  return t('dashboard.nextMatch.rankPoints', { rank: props.awayRank, points: props.awayPoints ?? 0 })
})

const probabilities = computed(() => {
  const homeRep = (props.homeClub?.reputation ?? 65) + 4 // slight home advantage
  const awayRep = props.awayClub?.reputation ?? 65
  const diff = homeRep - awayRep
  const draw = Math.max(18, Math.min(30, 26 - Math.round(Math.abs(diff) * 0.4)))
  const remaining = 100 - draw
  const homeShare = Math.max(20, Math.min(80, 50 + diff * 1.8))
  const home = Math.round((remaining * homeShare) / 100)
  const away = 100 - draw - home
  return { home, draw, away }
})

const briefingTitle = computed(() => {
  if (props.pressMessage) return messageTitle(props.pressMessage)
  if (props.match && props.homeClub && props.awayClub) {
    const opp = props.homeClub.id === props.playerClubId ? props.awayClub : props.homeClub
    return t('dashboard.nextMatch.prepTitle', { club: opp.shortName || opp.name })
  }
  return t('dashboard.nextMatch.staffReport')
})

const briefingText = computed(() => {
  if (props.pressMessage) {
    return messageSubtitle(props.pressMessage) || messageBody(props.pressMessage)
  }
  if (props.match) {
    return t('dashboard.nextMatch.prepText')
  }
  return t('dashboard.nextMatch.noMatchPrepText')
})

const formLabelKey = {
  V: 'standings.columns.won',
  E: 'standings.columns.drawn',
  D: 'standings.columns.lost',
} as const

function formBadgeClass(res: 'V' | 'E' | 'D'): string {
  if (res === 'V') return 'bg-primary text-on-primary'
  if (res === 'E') return 'bg-surface-variant text-on-surface'
  return 'bg-error/25 text-error border border-error/40'
}
</script>
