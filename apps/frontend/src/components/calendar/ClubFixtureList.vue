<template>
  <div class="flex flex-col gap-5" data-testid="club-fixtures">
    <p v-if="months.length === 0" class="p-8 text-center text-sm text-on-surface-variant">
      {{ t('calendar.noMatches') }}
    </p>
    <section
      v-for="month in months"
      :key="month.key"
      class="bg-surface-container-low rounded-xl border border-outline-variant/15 shadow-sm overflow-hidden"
    >
      <h2
        class="px-4 py-2.5 bg-surface-container font-headline-sm text-sm text-on-surface first-letter:uppercase"
      >
        {{ formatDatePart(`${month.key}-01`, locale, { month: 'long', year: 'numeric' }) }}
      </h2>
      <ul class="divide-y divide-outline-variant/15">
        <li
          v-for="match in month.matches"
          :key="match.id"
          class="grid grid-cols-[64px_minmax(0,1fr)_auto] md:grid-cols-[88px_minmax(0,1fr)_minmax(0,1fr)_72px_104px] items-center gap-3 px-4 py-2.5 transition-colors"
          :class="[
            match.id === nextMatchId ? 'bg-primary/10' : 'hover:bg-surface-container',
            match.status !== 'scheduled' ? 'cursor-pointer' : '',
          ]"
          @click="$emit('select', match)"
        >
          <span class="flex flex-col font-data-mono text-xs text-on-surface">
            {{ formatDatePart(match.date, locale, { day: '2-digit', month: 'short' }) }}
            <span class="text-[10px] text-on-surface-variant">
              {{ formatDatePart(match.date, locale, { weekday: 'short' }) }}
            </span>
          </span>

          <RouterLink
            :to="{ name: 'club', params: { id: opponentId(match, clubId) } }"
            class="flex items-center gap-2.5 min-w-0 text-sm font-semibold text-on-surface hover:text-primary"
            @click.stop
          >
            <ClubCrest
              :club="clubs[opponentId(match, clubId)]"
              :club-id="opponentId(match, clubId)"
              :size="26"
            />
            <span class="truncate">{{
              clubs[opponentId(match, clubId)]?.name ?? opponentId(match, clubId)
            }}</span>
          </RouterLink>

          <span class="hidden md:flex flex-col min-w-0 text-xs text-on-surface">
            <span class="truncate">{{ competitions[match.competitionId]?.name }}</span>
            <span class="text-[11px] text-on-surface-variant">{{ roundLabel(match) }}</span>
          </span>

          <span class="hidden md:block text-xs text-on-surface-variant">
            {{ t(isHomeClub(match, clubId) ? 'calendar.home' : 'calendar.away') }}
          </span>

          <ClubResult :match="match" :club-id="clubId" @select="$emit('select', match)" />
        </li>
      </ul>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { Club, Competition, Match } from '@eleven/shared-types'
import ClubCrest from '@/components/app/ClubCrest.vue'
import ClubResult from './ClubResult.vue'
import { groupByMonth, isHomeClub, opponentId } from '@/utils/fixtures'
import { formatDatePart } from '@/utils/formatters'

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

const months = computed(() => groupByMonth(props.matches))
const nextMatchId = computed(
  () => props.matches.find((match) => match.status !== 'simulated')?.id ?? null,
)
</script>
