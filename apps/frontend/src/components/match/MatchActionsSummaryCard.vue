<template>
  <div class="rounded-2xl bg-surface-container-low border border-outline-variant/15 p-5 shadow-xl flex flex-col gap-3">
    <!-- Header -->
    <div class="flex items-center justify-between pb-2.5 border-b border-outline-variant/10">
      <div class="flex items-center gap-2">
        <span class="material-symbols-outlined text-primary text-[20px]">format_list_bulleted</span>
        <h3 class="font-headline text-sm font-bold text-on-surface">
          {{ t('match.postMatch.actionsSummary') }}
        </h3>
      </div>
      <span class="font-data text-xs text-outline">
        ({{ filteredKeyEvents.length }})
      </span>
    </div>

    <!-- Events list -->
    <div v-if="filteredKeyEvents.length > 0" class="flex flex-col divide-y divide-outline-variant/10 max-h-[420px] overflow-y-auto pr-1">
      <div
        v-for="(ev, idx) in filteredKeyEvents"
        :key="idx"
        class="py-2.5 flex items-center justify-between gap-3 text-xs hover:bg-surface-container/50 px-2 rounded-lg transition-colors"
      >
        <!-- Minute + Action Badge + Detail -->
        <div class="flex items-center gap-1 min-w-0 flex-1">
          <!-- Minute -->
          <span
            class="px-1 py-0.5 rounded text-xs"
            :class="badgeMinuteClass(ev.type)"
          >
            {{ ev.minute }}'
          </span>

          <!-- Action Name & Icon -->
          <span class="material-symbols-outlined text-[14px] rounded" :class="badgeActionClass(ev.type)">
            {{ actionIcon(ev.type) }}
          </span>
          <!-- <div
            class="flex items-center gap-1 px-1 py-0.5 rounded text-[11px] font-bold shrink-0 font-headline uppercase tracking-wider"
            :class=""
          >
          </div> -->

          <!-- Description details with player links -->
          <div class="flex items-center gap-1.5 flex-wrap min-w-0">
            <!-- Goal -->
            <template v-if="ev.type === 'goal'">
              <RouterLink
                v-if="ev.playerId"
                :to="{ name: 'player', params: { id: ev.playerId } }"
                class="font-headline text-xs font-bold text-on-surface hover:text-primary hover:underline transition-colors"
              >
                {{ playerName(ev.playerId) }}
              </RouterLink>
              <span v-else class="text-on-surface font-semibold">
                {{ playerName(ev.playerId) }}
              </span>

              <span v-if="ev.relatedPlayerId" class="text-outline text-[11px] italic">
                ({{ t('match.postMatch.assistBy', { name: playerName(ev.relatedPlayerId) }) }})
              </span>
            </template>

            <!-- Yellow or Red Card -->
            <template v-else-if="ev.type === 'yellow_card' || ev.type === 'red_card'">
              <RouterLink
                v-if="ev.playerId"
                :to="{ name: 'player', params: { id: ev.playerId } }"
                class="font-headline text-xs font-bold text-on-surface hover:text-primary hover:underline transition-colors"
              >
                {{ playerName(ev.playerId) }}
              </RouterLink>
              <span v-else class="text-on-surface font-semibold">
                {{ playerName(ev.playerId) }}
              </span>

              <span
                v-if="ev.type === 'red_card'"
                class="px-1.5 py-0.2 rounded bg-error/20 text-error font-data text-[10px] font-bold"
              >
                {{ t('match.postMatch.suspensionNotice') }}
              </span>
            </template>

            <!-- Substitution -->
            <template v-else-if="ev.type === 'substitution'">
              <span class="text-error font-medium">🔴</span>
              <RouterLink
                v-if="ev.playerId"
                :to="{ name: 'player', params: { id: ev.playerId } }"
                class="font-headline text-xs font-semibold text-on-surface hover:text-primary hover:underline transition-colors"
              >
                {{ playerName(ev.playerId) }}
              </RouterLink>
              <span v-else class="text-on-surface">{{ playerName(ev.playerId) }}</span>

              <span class="text-outline text-xs">➔</span>

              <span class="text-primary font-medium">🟢</span>
              <RouterLink
                v-if="ev.relatedPlayerId"
                :to="{ name: 'player', params: { id: ev.relatedPlayerId } }"
                class="font-headline text-xs font-semibold text-on-surface hover:text-primary hover:underline transition-colors"
              >
                {{ playerName(ev.relatedPlayerId) }}
              </RouterLink>
              <span v-else class="text-on-surface">{{ playerName(ev.relatedPlayerId) }}</span>
            </template>

            <!-- Injury -->
            <template v-else-if="ev.type === 'injury'">
              <RouterLink
                v-if="ev.playerId"
                :to="{ name: 'player', params: { id: ev.playerId } }"
                class="font-headline text-xs font-bold text-error hover:underline transition-colors"
              >
                {{ playerName(ev.playerId) }}
              </RouterLink>
              <span v-else class="text-error font-semibold">
                {{ playerName(ev.playerId) }}
              </span>

              <span class="px-1.5 py-0.2 rounded bg-error/20 text-error font-data text-[10px] font-bold">
                {{ t('match.postMatch.injuryNotice') }}
              </span>
            </template>

            <!-- Fallback text -->
            <template v-else>
              <span class="text-on-surface-variant text-xs">{{ ev.description }}</span>
            </template>
          </div>
        </div>

        <!-- Club Crest & Name -->
        <div
          v-if="ev.clubId"
          class="flex items-center gap-1.5 shrink-0 cursor-pointer hover:opacity-80 transition-opacity"
          @click="router.push({ name: 'club', params: { id: ev.clubId } })"
        >
          <ClubCrest :club-id="ev.clubId" :size="18" />
          <span class="text-[11px] text-outline hidden sm:inline-block max-w-[90px] truncate">
            {{ clubName(ev.clubId) }}
          </span>
        </div>
      </div>
    </div>

    <!-- Empty State -->
    <div v-else class="py-6 text-center text-outline text-xs italic">
      {{ t('match.postMatch.noKeyEvents') }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { MatchEvent, Player } from '@eleven/shared-types'
import ClubCrest from '@/components/app/ClubCrest.vue'

const props = defineProps<{
  events: MatchEvent[]
  playerDirectory: Map<string, Player>
  homeClubId: string
  awayClubId: string
  homeClubName: string
  awayClubName: string
}>()

const { t } = useI18n()
const router = useRouter()

const filteredKeyEvents = computed(() => {
  return props.events
    .filter((e) => e.type !== 'tactic_highlight')
    .sort((a, b) => a.minute - b.minute)
})

function playerName(id?: string): string {
  if (!id) return '—'
  const p = props.playerDirectory.get(id)
  return p?.displayName || p?.name || id
}

function clubName(id: string): string {
  if (id === props.homeClubId) return props.homeClubName
  if (id === props.awayClubId) return props.awayClubName
  return id
}

function actionName(type: MatchEvent['type']): string {
  switch (type) {
    case 'goal':
      return t('match.postMatch.actionGoal')
    case 'yellow_card':
      return t('match.postMatch.actionYellowCard')
    case 'red_card':
      return t('match.postMatch.actionRedCard')
    case 'substitution':
      return t('match.postMatch.actionSub')
    case 'injury':
      return t('match.postMatch.actionInjury')
    default:
      return type
  }
}

function actionIcon(type: MatchEvent['type']): string {
  switch (type) {
    case 'goal':
      return 'sports_soccer'
    case 'yellow_card':
    case 'red_card':
      return 'style'
    case 'substitution':
      return 'swap_horiz'
    case 'injury':
      return 'medical_services'
    default:
      return 'sports'
  }
}

function badgeMinuteClass(type: MatchEvent['type']): string {
  switch (type) {
    case 'goal':
      return 'bg-primary text-on-primary'
    case 'yellow_card':
      return 'bg-yellow-500 text-yellow-800'
    case 'red_card':
    case 'injury':
      return 'bg-red-400 text-red-900'
    default:
      return 'bg-gray-400 text-gray-900'
  }
}

function badgeActionClass(type: MatchEvent['type']): string {
  switch (type) {
    case 'goal':
      return 'bg-primary/15 text-primary border border-primary/30'
    case 'yellow_card':
      return 'bg-yellow-500/15 text-yellow-500 border border-yellow-500/30'
    case 'red_card':
      return 'bg-red-400/20 text-red-400 border border-red-400/30'
    case 'injury':
      return 'bg-red-400/15 text-red-400 border border-red-400/30'
    default:
      return 'bg-gray-400/15 text-gray-400 border border-gray-400/30'
  }
}
</script>
