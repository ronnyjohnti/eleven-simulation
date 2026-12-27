<template>
  <div class="flex flex-col gap-4 my-2 relative z-10">
    <div class="bg-surface-container rounded-2xl p-5 border border-outline-variant/15 flex flex-col gap-4 shadow-sm">
      <!-- Cup Draw Header -->
      <div class="flex items-center justify-between border-b border-outline-variant/15 pb-3 flex-wrap gap-2">
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 rounded-xl bg-amber-500/15 text-tertiary-container flex items-center justify-center font-bold">
            <span class="material-symbols-outlined text-[24px]">emoji_events</span>
          </div>
          <div class="flex flex-col">
            <span class="font-label-xs text-[10px] text-outline uppercase tracking-wider font-bold">
              {{ t('inbox.cupDraw.title') }}
            </span>
            <h3 class="font-headline-sm text-base text-on-surface font-bold">
              {{ messageTitle(message) }}
            </h3>
          </div>
        </div>

        <span class="px-2.5 py-1 rounded-full bg-surface-container-highest text-secondary text-xs font-data-mono font-bold">
          {{ messageSubtitle(message) }}
        </span>
      </div>

      <!-- Spotlight: User Club Matchup -->
      <div
        v-if="userMatchup"
        class="p-4 rounded-xl bg-surface-container-lowest border border-outline-variant/20 flex flex-col gap-3 shadow-inner"
      >
        <span class="font-label-xs text-[10px] uppercase tracking-wider text-primary font-bold flex items-center gap-1.5">
          <span class="material-symbols-outlined text-[14px]">star</span>
          {{ t('inbox.cupDraw.yourMatch') }}
        </span>

        <div class="flex items-center justify-around py-2">
          <!-- Home Club -->
          <div class="flex flex-col items-center gap-1.5 min-w-[120px] text-center">
            <ClubCrest v-if="userMatchup.homeClub" :club="userMatchup.homeClub" :size="40" />
            <div v-else class="w-10 h-10 rounded-full bg-surface-container-high flex items-center justify-center text-outline">
              <span class="material-symbols-outlined text-[20px]">shield</span>
            </div>
            <span class="font-headline-sm text-sm font-bold text-on-surface max-w-[140px] truncate">
              {{ userMatchup.home }}
            </span>
            <span class="px-2 py-0.5 rounded text-[10px] font-bold font-data-mono uppercase tracking-wider" :class="userMatchup.isHome ? 'bg-primary/20 text-primary' : 'bg-surface-container text-outline'">
              {{ t('inbox.cupDraw.homeAdvantage') }}
            </span>
          </div>

          <!-- VS Badge -->
          <div class="flex flex-col items-center gap-1">
            <span class="w-8 h-8 rounded-full bg-surface-container-high flex items-center justify-center font-display-md text-xs font-bold text-outline">
              VS
            </span>
          </div>

          <!-- Away Club -->
          <div class="flex flex-col items-center gap-1.5 min-w-[120px] text-center">
            <ClubCrest v-if="userMatchup.awayClub" :club="userMatchup.awayClub" :size="40" />
            <div v-else class="w-10 h-10 rounded-full bg-surface-container-high flex items-center justify-center text-outline">
              <span class="material-symbols-outlined text-[20px]">shield</span>
            </div>
            <span class="font-headline-sm text-sm font-bold text-on-surface max-w-[140px] truncate">
              {{ userMatchup.away }}
            </span>
            <span class="px-2 py-0.5 rounded text-[10px] font-bold font-data-mono uppercase tracking-wider" :class="!userMatchup.isHome ? 'bg-primary/20 text-primary' : 'bg-surface-container text-outline'">
              {{ t('inbox.cupDraw.awayAdvantage') }}
            </span>
          </div>
        </div>
      </div>

      <!-- Narrative Dispatch Body -->
      <div v-if="narrative" class="p-3.5 rounded-xl bg-surface-container-low text-xs lg:text-sm text-on-surface leading-relaxed border border-outline-variant/10">
        <p class="whitespace-pre-line">{{ narrative }}</p>
      </div>

      <!-- List of All Drawn Matchups -->
      <div v-if="ties.length > 0" class="flex flex-col gap-2">
        <div class="flex items-center justify-between">
          <span class="font-label-xs text-[10px] uppercase tracking-wider text-outline font-bold">
            {{ t('inbox.cupDraw.allMatches') }} ({{ ties.length }})
          </span>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-[300px] overflow-y-auto pr-1">
          <div
            v-for="(m, idx) in ties"
            :key="idx"
            class="p-2.5 rounded-xl bg-surface-container-high/60 border border-outline-variant/15 flex items-center justify-between text-xs transition-colors hover:bg-surface-container-high"
            :class="m.isUserMatch ? 'ring-1 ring-primary/40 bg-primary/5' : ''"
          >
            <div class="flex items-center gap-2 truncate">
              <span v-if="m.isUserMatch" class="material-symbols-outlined text-primary text-[14px]">star</span>
              <span class="font-semibold text-on-surface truncate">{{ m.home }}</span>
            </div>
            <span class="text-outline font-data-mono px-1.5 shrink-0 text-[11px]">x</span>
            <div class="flex items-center justify-end gap-2 truncate">
              <span class="font-semibold text-on-surface truncate text-right">{{ m.away }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Footer Action -->
      <div class="pt-3 border-t border-outline-variant/15 flex items-center justify-end">
        <RouterLink
          :to="bracketRoute"
          class="px-4 py-2 rounded-xl bg-primary hover:bg-primary-container text-on-primary font-headline-sm text-xs uppercase tracking-wider transition-all flex items-center gap-1.5 font-bold shadow-sm"
        >
          <span class="material-symbols-outlined text-[16px]">account_tree</span>
          <span>{{ t('inbox.cupDraw.viewBracket') }}</span>
        </RouterLink>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { baseCompetitionId } from '@eleven/simulation-engine'
import { cupIdFromDraw, messageBody, messageSubtitle, messageTitle } from '@/utils/gameText'
import ClubCrest from '@/components/app/ClubCrest.vue'
import type { Club, InboxMessage } from '@eleven/shared-types'

const props = defineProps<{
  message: InboxMessage
  clubsMap: Record<string, Club>
}>()

/** The bracket of the cup that was drawn, in the season of the draw. */
const bracketRoute = computed(() => {
  const cupId = cupIdFromDraw(props.message)
  return {
    name: 'competitions',
    query: {
      tab: 'bracket',
      ...(cupId ? { id: baseCompetitionId(cupId), season: props.message.date.slice(0, 4) } : {}),
    },
  }
})

const { t } = useI18n()

const narrative = computed(() => messageBody(props.message))

/** Older saves only have the ties written in the message body. */
const ties = computed(() =>
  (props.message.cupTies ?? []).map(({ homeClubId, awayClubId }) => ({
    home: props.clubsMap[homeClubId]?.name ?? homeClubId,
    away: props.clubsMap[awayClubId]?.name ?? awayClubId,
    homeClub: props.clubsMap[homeClubId] ?? null,
    awayClub: props.clubsMap[awayClubId] ?? null,
    isHome: homeClubId === props.message.clubId,
    isUserMatch: [homeClubId, awayClubId].includes(props.message.clubId),
  })),
)

const userMatchup = computed(() => ties.value.find((tie) => tie.isUserMatch) ?? null)
</script>
