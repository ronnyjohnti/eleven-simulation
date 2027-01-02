<template>
  <header class="fixed top-0 left-0 lg:left-64 right-0 z-30 h-16 bg-surface-container-low/95 backdrop-blur-md border-b border-outline-variant/20 px-4 lg:px-6 flex items-center justify-between gap-3">
    <!-- Left: Mobile Menu + Club Context + Date -->
    <div class="flex items-center gap-3 lg:gap-5 min-w-0">
      <button
        type="button"
        class="lg:hidden p-2 rounded-lg bg-surface-container-high text-on-surface hover:text-primary transition-colors"
        :aria-label="t('sidebar.openMenu')"
        @click="$emit('toggle-sidebar')"
      >
        <span class="material-symbols-outlined text-[20px]">menu</span>
      </button>

      <!-- Club Crest + Name + League/Rank -->
      <div class="flex items-center gap-3 min-w-0">
        <ClubCrest :club="club" :club-id="club?.id" :size="36" />
        <div class="flex flex-col min-w-0">
          <div class="flex items-center gap-2 min-w-0">
            <span class="font-headline-sm text-sm lg:text-base text-on-surface truncate">
              {{ club?.name ?? t('topHeader.clubFallback') }}
            </span>
            <span
              v-if="leagueRank"
              class="hidden sm:inline-flex font-label-xs text-[10px] px-1.5 py-0.5 rounded bg-primary/15 text-primary border border-primary/25 font-bold shrink-0"
            >
              #{{ leagueRank }}
            </span>
          </div>
          <span class="font-label-xs text-[11px] text-on-surface-variant truncate">
            {{ competitionName || t('topHeader.currentSeason') }}
            <template v-if="matchday"> • {{ t('topHeader.round', { matchday }) }}</template>
          </span>
        </div>
      </div>

      <div class="hidden xl:block h-7 w-px bg-outline-variant/25" />

      <!-- Date & Matchday -->
      <div class="hidden xl:flex items-center gap-2 text-on-surface-variant">
        <span class="material-symbols-outlined text-[18px] text-secondary">calendar_today</span>
        <div class="flex flex-col">
          <span class="font-data-mono text-xs text-on-surface font-semibold leading-tight capitalize whitespace-nowrap">
            {{ formattedDate }}
          </span>
          <span class="font-label-xs text-[10px] text-outline leading-tight">
            {{ weekdayLabel }}
          </span>
        </div>
      </div>
    </div>

    <!-- Right: Budgets, Next Match, Bell & Primary Advance Button -->
    <div class="flex items-center gap-2.5 lg:gap-4 shrink-0">
      <!-- Financial Budgets Pill -->
      <RouterLink
        :to="{ name: 'finances' }"
        class="hidden md:flex items-center gap-3.5 px-3 py-1.5 rounded-lg bg-surface-container-lowest border border-outline-variant/15 hover:border-primary/30 transition-colors"
      >
        <div class="flex flex-col">
          <span class="font-label-xs text-[9px] text-outline uppercase tracking-wider">{{ t('topHeader.transferBudget') }}</span>
          <span class="font-data-mono text-xs text-primary font-bold">
            {{ formatMoney(transferBudget?.available ?? 0) }}
          </span>
        </div>
        <div class="h-5 w-px bg-outline-variant/20" />
        <div class="flex flex-col">
          <span class="font-label-xs text-[9px] text-outline uppercase tracking-wider">{{ t('topHeader.balance') }}</span>
          <span class="font-data-mono text-xs text-on-surface font-semibold">
            {{ formatMoney(club?.finances?.balance ?? 0) }}
          </span>
        </div>
      </RouterLink>

      <!-- Next Match Mini Pill -->
      <RouterLink
        v-if="nextOpponentShort"
        :to="{ name: 'calendar' }"
        class="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-surface-container border border-outline-variant/15 hover:border-secondary/35 transition-colors"
        :class="{ 'xl:hidden 2xl:flex': canPlayAtOnce }"
      >
        <span class="w-2 h-2 rounded-full bg-tertiary-container animate-pulse" />
        <span class="font-label-xs text-[11px] text-on-surface-variant">
          {{ t('topHeader.nextMatchPrefix') }} <strong class="text-on-surface">{{ nextOpponentShort }}</strong>
        </span>
      </RouterLink>

      <button
        type="button"
        class="flex items-center gap-2 p-2 rounded-lg bg-surface-container hover:bg-surface-container-high text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer"
        :aria-label="t('globalSearch.open')"
        :title="`${t('globalSearch.open')} (Ctrl+Alt+F)`"
        aria-keyshortcuts="Control+Alt+F"
        @click="$emit('search')"
      >
        <span class="material-symbols-outlined text-[20px]">search</span>
      </button>

      <!-- Notifications Bell -->
      <RouterLink
        :to="{ name: 'inbox' }"
        class="relative p-2 rounded-lg bg-surface-container hover:bg-surface-container-high text-on-surface-variant hover:text-on-surface transition-colors"
        :aria-label="t('topHeader.notifications')"
      >
        <span class="material-symbols-outlined text-[20px]">notifications</span>
        <span
          v-if="unreadCount > 0"
          class="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-error text-on-error font-data-mono text-[10px] font-bold flex items-center justify-center"
        >
          {{ unreadCount > 9 ? '9+' : unreadCount }}
        </span>
      </RouterLink>

      <button
        v-if="skipping || canSkip"
        type="button"
        class="flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-surface-container-high border border-outline-variant/20 text-on-surface text-xs font-semibold hover:bg-surface-container-highest transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        :disabled="advancing && !skipping"
        :title="t(skipping ? 'topHeader.stop' : 'topHeader.toNextMatchHint')"
        :aria-label="t(skipping ? 'topHeader.stop' : 'topHeader.toNextMatch')"
        @click="skipping ? $emit('stop') : $emit('skip')"
      >
        <span class="material-symbols-outlined text-[18px]">
          {{ skipping ? 'stop_circle' : 'fast_forward' }}
        </span>
        <span class="hidden 2xl:inline">
          {{ t(skipping ? 'topHeader.stop' : 'topHeader.toNextMatch') }}
        </span>
      </button>

      <button
        v-if="canPlayAtOnce && !isMatchRoute"
        type="button"
        class="flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-surface-container-high border border-outline-variant/20 text-on-surface text-xs font-semibold hover:bg-surface-container-highest transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        :disabled="advancing"
        :title="t('match.instantResultHint')"
        :aria-label="t('match.instantResult')"
        @click="$emit('instant-result')"
      >
        <span class="material-symbols-outlined text-[18px]">bolt</span>
        <span class="hidden xl:inline">{{ t('match.instantResult') }}</span>
      </button>

      <!-- Primary Advance Action -->
      <button
        type="button"
        :disabled="isMatchRoute ? liveMatch.isPreparing || isPressPending : advancing"
        class="glow-action-btn flex items-center gap-2 px-4 lg:px-5 py-2 rounded-xl bg-gradient-to-r from-primary to-primary-container text-on-primary font-headline-sm text-xs lg:text-sm font-bold tracking-wide transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
        :class="{ 'opacity-60 ring-2 ring-tertiary-container/50': isMatchRoute && isPressPending }"
        @click="$emit('advance')"
      >
        <span class="material-symbols-outlined text-[18px] material-symbols-filled">
          {{
            isMatchRoute
              ? isMatchOver
                ? 'check_circle'
                : 'fast_forward'
              : advancing
                ? 'hourglass_top'
                  : 'play_arrow'
          }}
        </span>
        <div class="flex flex-col items-start leading-none">
          <span class="text-[11px] lg:text-xs font-bold uppercase tracking-wider">
            {{
              isMatchRoute
                ? isMatchOver
                  ? t('topHeader.finishMatch')
                  : t('topHeader.skipToEnd')
                : advancing
                  ? t('topHeader.simulating')
                  : hasLiveMatch
                    ? t('topHeader.returnToMatch')
                      : t('topHeader.advance')
            }}
          </span>
          <span class="hidden sm:block text-[9px] font-medium opacity-80 mt-0.5">
            {{
              isMatchRoute
                ? isMatchOver
                  ? isPressPending
                    ? t('topHeader.pressRequired')
                    : t('topHeader.continue')
                  : t('topHeader.advanceMatch')
                : hasLiveMatch
                  ? t('topHeader.matchInProgress')
                  : hasPendingMatch
                    ? t('topHeader.nextWeekMatch')
                    : t('topHeader.simulateWeek')
            }}
          </span>
        </div>
      </button>
    </div>
  </header>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { Club } from '@eleven/shared-types'
import { useLiveMatchStore } from '@/stores/useLiveMatchStore'
import { useTransferBudget } from '@/composables/useTransferBudget'
import ClubCrest from '@/components/app/ClubCrest.vue'
import { formatMoney } from '@/utils/money'

interface Props {
  club?: Club | null | undefined
  currentDate?: string | undefined
  matchday?: number | string | undefined
  competitionName?: string | undefined
  leagueRank?: number | null | undefined
  nextOpponentShort?: string | undefined
  unreadCount?: number
  advancing?: boolean
  /** The club still has a match to play in the current week. */
  hasPendingMatch?: boolean
  /** The manager left a match that is still being played. */
  hasLiveMatch?: boolean
  /** The club plays this week, and only the result may be seen. */
  canPlayAtOnce?: boolean
  /** There are weeks without matches ahead, which may pass at once. */
  canSkip?: boolean
  skipping?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  unreadCount: 0,
  advancing: false,
})

defineEmits<{
  (e: 'advance'): void
  (e: 'skip'): void
  (e: 'stop'): void
  /** The match of this week, without watching it. */
  (e: 'instant-result'): void
  (e: 'search'): void
  (e: 'toggle-sidebar'): void
}>()

const { t, locale } = useI18n()
const { currentYear: transferBudget } = useTransferBudget()
const route = useRoute()
const liveMatch = useLiveMatchStore()
const isMatchRoute = computed(() => route.name === 'match')
/** A match already in the save, only being looked at: nothing to skip and nobody to answer. */
const isPastMatch = computed(
  () =>
    isMatchRoute.value && !liveMatch.isPreparing && liveMatch.activeMatchId !== route.params.id,
)
const isMatchOver = computed(() => isPastMatch.value || liveMatch.finished)
const isPressPending = computed(
  () => !isPastMatch.value && liveMatch.finished && !liveMatch.pressResolved,
)

const formattedDate = computed(() => {
  if (!props.currentDate) return '—'
  const d = new Date(props.currentDate)
  if (Number.isNaN(d.getTime())) return props.currentDate
  return d.toLocaleDateString(locale.value, { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' })
})

const weekdayLabel = computed(() => {
  if (!props.currentDate) return ''
  const d = new Date(props.currentDate)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleDateString(locale.value, { weekday: 'long', timeZone: 'UTC' })
})

</script>
