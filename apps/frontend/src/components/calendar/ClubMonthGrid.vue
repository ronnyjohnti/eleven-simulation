<template>
  <section
    class="bg-surface-container-low rounded-xl border border-outline-variant/15 shadow-sm overflow-hidden"
  >
    <header class="flex items-center justify-between gap-3 px-4 py-3">
      <h2 class="font-headline-sm text-base text-on-surface first-letter:uppercase">
        {{ formatDatePart(`${month}-01`, locale, { month: 'long', year: 'numeric' }) }}
      </h2>
      <div class="flex items-center gap-1">
        <button
          type="button"
          class="p-1.5 rounded-lg text-on-surface hover:bg-surface-container-high cursor-pointer"
          :aria-label="t('calendar.previousMonth')"
          @click="month = shiftMonth(month, -1)"
        >
          <span class="material-symbols-outlined text-[20px]">chevron_left</span>
        </button>
        <button
          type="button"
          class="px-3 py-1.5 rounded-lg text-xs text-on-surface hover:bg-surface-container-high cursor-pointer"
          @click="month = initialMonth()"
        >
          {{ t('calendar.today') }}
        </button>
        <button
          type="button"
          class="p-1.5 rounded-lg text-on-surface hover:bg-surface-container-high cursor-pointer"
          :aria-label="t('calendar.nextMonth')"
          @click="month = shiftMonth(month, 1)"
        >
          <span class="material-symbols-outlined text-[20px]">chevron_right</span>
        </button>
      </div>
    </header>

    <div class="grid grid-cols-7 border-t border-outline-variant/15">
      <span
        v-for="day in days.slice(0, 7)"
        :key="day.key"
        class="py-2 text-center text-[10px] uppercase tracking-wider font-semibold text-on-surface-variant bg-surface-container"
      >
        {{ formatDatePart(day.key, locale, { weekday: 'short' }) }}
      </span>

      <div
        v-for="day in days"
        :key="day.key"
        class="min-h-[104px] p-0.5 sm:p-1.5 border-t border-r border-outline-variant/15 flex flex-col gap-1 min-w-0"
        :class="day.inMonth ? '' : 'bg-surface-container-lowest'"
        :data-day="day.key"
      >
        <span
          class="font-data-mono text-[11px] w-6 h-6 flex items-center justify-center rounded-full"
          :class="
            day.key === today
              ? 'bg-primary text-on-primary font-bold'
              : 'text-on-surface-variant'
          "
        >
          {{ day.day }}
        </span>
        <button
          v-for="match in matchesByDay[day.key]"
          :key="match.id"
          type="button"
          class="w-full rounded-lg px-0 py-1.5 sm:p-1.5 flex flex-col items-center gap-1 text-on-surface border-l-2 sm:border-l-4 bg-surface-container-high transition-colors"
          :class="[
            BORDERS[matchOutcome(match, clubId) ?? 'pending'],
            match.status === 'scheduled'
              ? 'cursor-default'
              : 'cursor-pointer hover:bg-surface-container-highest',
          ]"
          :title="tooltip(match)"
          @click="$emit('select', match)"
        >
          <span class="flex items-center gap-1.5 max-w-full">
            <ClubCrest
              :club="clubs[opponentId(match, clubId)]"
              :club-id="opponentId(match, clubId)"
              :size="22"
            />
            <span class="hidden sm:block text-xs font-semibold truncate">{{ opponentShort(match) }}</span>
          </span>
          <span class="font-data-mono text-[10px] sm:text-[11px] tracking-tighter sm:tracking-normal truncate max-w-full">
            <template v-if="match.status === 'simulated' && match.result">
              {{ match.result.homeGoals }} – {{ match.result.awayGoals }}
            </template>
            <template v-else-if="match.status === 'live'">{{ t('calendar.live') }}</template>
            <template v-else>
              {{ t(isHomeClub(match, clubId) ? 'calendar.home' : 'calendar.away') }}
            </template>
          </span>
          <span class="hidden lg:block text-[10px] text-on-surface-variant truncate max-w-full">
            {{ competitions[match.competitionId]?.name }}
          </span>
        </button>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Club, Competition, Match } from '@eleven/shared-types'
import ClubCrest from '@/components/app/ClubCrest.vue'
import { isHomeClub, matchOutcome, monthDays, opponentId, shiftMonth } from '@/utils/fixtures'
import { formatDatePart } from '@/utils/formatters'

const BORDERS = {
  win: 'border-primary',
  draw: 'border-outline',
  loss: 'border-error',
  pending: 'border-secondary',
}

const props = defineProps<{
  clubId: string
  matches: Match[]
  clubs: Record<string, Club>
  competitions: Record<string, Competition>
  roundLabel: (match: Match) => string
  currentDate: string
}>()

defineEmits<{ select: [match: Match] }>()

const { t, locale } = useI18n()

const today = computed(() => props.currentDate.slice(0, 10))
const month = ref(initialMonth())
// Weeks start on Monday in Spain, and on Sunday in Brazil and the United States
const days = computed(() => monthDays(month.value, locale.value === 'es-ES' ? 1 : 0))
const matchesByDay = computed(() => {
  const byDay: Record<string, Match[]> = {}
  for (const match of props.matches) (byDay[match.date.slice(0, 10)] ??= []).push(match)
  return byDay
})

/** The current month or, for another season, the closest one with matches. */
function initialMonth(): string {
  const current = props.currentDate.slice(0, 7)
  const first = props.matches[0]?.date.slice(0, 7) ?? current
  const last = props.matches.at(-1)?.date.slice(0, 7) ?? current
  if (current < first) return first
  return current > last ? last : current
}

// Advancing the week brings the calendar along
watch(
  () => props.currentDate,
  () => {
    month.value = initialMonth()
  },
)

function opponentShort(match: Match): string {
  const club = props.clubs[opponentId(match, props.clubId)]
  return club?.shortName || club?.name || opponentId(match, props.clubId)
}

function tooltip(match: Match): string {
  const opponent = props.clubs[opponentId(match, props.clubId)]?.name ?? ''
  const competition = props.competitions[match.competitionId]?.name ?? ''
  return `${opponent} • ${competition} • ${props.roundLabel(match)}`
}
</script>
