<template>
  <header
    class="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 lg:gap-4 px-3 lg:px-5 py-2 bg-surface-container-low border-b border-outline-variant/15"
  >
    <div
      v-for="side in sides"
      :key="side.key"
      class="flex items-center gap-2.5 min-w-0"
      :class="side.key === 'home' ? 'order-1' : 'order-3 flex-row-reverse text-right'"
    >
      <ClubCrest :club-id="side.clubId" :club="side.club" :size="36" />
      <div class="min-w-0">
        <p class="font-headline text-sm lg:text-lg font-bold text-on-surface truncate">
          <span class="hidden sm:inline">{{ side.name }}</span>
          <span class="sm:hidden">{{ side.club?.shortName || side.name }}</span>
        </p>
        <p v-if="side.scorers" class="text-[11px] text-on-surface-variant truncate" :title="side.scorers">
          {{ side.scorers }}
        </p>
      </div>
    </div>

    <div class="order-2 flex flex-col items-center px-1 lg:px-6">
      <div class="flex items-center gap-2 font-display !text-[2rem] !leading-none font-bold text-on-surface">
        <span data-testid="home-goals">{{ homeGoals }}</span>
        <span class="text-outline text-xl">:</span>
        <span data-testid="away-goals">{{ awayGoals }}</span>
      </div>
      <p class="mt-1 flex items-center gap-1.5 text-[11px] font-bold whitespace-nowrap">
        <span
          class="w-1.5 h-1.5 rounded-full"
          :class="isPaused ? 'bg-outline' : 'bg-error animate-pulse'"
        />
        <span class="font-data text-primary" data-testid="match-minute">{{ minute }}</span>
        <span class="text-on-surface-variant">{{ period }}</span>
      </p>
      <p v-for="line in decisionLines" :key="line" class="text-[11px] text-on-surface-variant">
        {{ line }}
      </p>
    </div>
  </header>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { Club, Match, MatchEvent } from '@eleven/shared-types'
import ClubCrest from '@/components/app/ClubCrest.vue'

const props = defineProps<{
  match: Match
  homeClub: Club | null
  awayClub: Club | null
  homeClubName: string
  awayClubName: string
  homeGoals: number
  awayGoals: number
  events: MatchEvent[]
  minute: string
  period: string
  isPaused: boolean
  decisionLines: string[]
  playerName: (playerId: string) => string
}>()

function scorersOf(clubId: string): string {
  const minutes = new Map<string, number[]>()
  for (const { type, clubId: scoringClubId, playerId, minute } of props.events) {
    if (type !== 'goal' || scoringClubId !== clubId) continue
    const name = playerId ? props.playerName(playerId) : '—'
    minutes.set(name, [...(minutes.get(name) ?? []), minute])
  }
  return [...minutes]
    .map(([name, goals]) => `${name} ${goals.map((goal) => `${goal}'`).join(', ')}`)
    .join(' · ')
}

const sides = computed(() => [
  {
    key: 'home',
    clubId: props.match.homeClubId,
    club: props.homeClub,
    name: props.homeClubName,
    scorers: scorersOf(props.match.homeClubId),
  },
  {
    key: 'away',
    clubId: props.match.awayClubId,
    club: props.awayClub,
    name: props.awayClubName,
    scorers: scorersOf(props.match.awayClubId),
  },
])
</script>
