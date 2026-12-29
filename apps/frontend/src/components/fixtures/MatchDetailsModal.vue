<template>
  <Teleport to="body">
    <div
      class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      :aria-label="t('calendar.matchDetails')"
      @mousedown.self="$emit('close')"
    >
      <div
        class="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-surface-container-low border border-outline-variant/30 shadow-2xl p-5 flex flex-col gap-5"
      >
        <header class="flex items-center justify-between gap-3">
          <p class="text-xs text-on-surface-variant">{{ subtitle }}</p>
          <button
            ref="closeButton"
            type="button"
            class="p-1.5 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high cursor-pointer"
            :aria-label="t('common.close')"
            @click="$emit('close')"
          >
            <span class="material-symbols-outlined text-[20px]">close</span>
          </button>
        </header>

        <div class="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-4">
          <RouterLink
            v-for="side in sides"
            :key="side.clubId"
            :to="{ name: 'club', params: { id: side.clubId } }"
            class="flex flex-col items-center gap-2 text-center text-sm font-semibold text-on-surface hover:text-primary"
            :class="side.key === 'home' ? 'order-1' : 'order-3'"
            @click="$emit('close')"
          >
            <ClubCrest :club="clubs[side.clubId]" :club-id="side.clubId" :size="48" />
            {{ clubs[side.clubId]?.name ?? side.clubId }}
          </RouterLink>
          <div class="order-2 text-center">
            <strong class="font-display text-4xl text-on-surface whitespace-nowrap">
              {{ match.result?.homeGoals }} – {{ match.result?.awayGoals }}
            </strong>
            <p v-if="match.result?.extraTime" class="text-xs text-on-surface-variant mt-1">
              {{ t('match.afterExtraTime') }}
            </p>
            <p v-if="match.result?.penalties" class="text-xs text-on-surface-variant mt-1">
              {{ t('match.penaltyScore', {
            home: match.result.penalties.home,
            away: match.result.penalties.away,
          }) }}
            </p>
          </div>
        </div>

        <section>
          <h3 class="font-headline-sm text-sm text-on-surface mb-2">{{ t('calendar.keyEvents') }}</h3>
          <p v-if="keyEvents.length === 0" class="text-xs text-on-surface-variant">
            {{ t('calendar.noKeyEvents') }}
          </p>
          <ol v-else class="grid grid-cols-2 gap-x-6 gap-y-1.5 text-xs text-on-surface">
            <li
              v-for="(event, index) in keyEvents"
              :key="index"
              class="flex items-center gap-2"
              :class="
                event.clubId === match.homeClubId ? 'col-start-1' : 'col-start-2 flex-row-reverse'
              "
            >
              <span class="font-data-mono text-on-surface-variant">{{ event.minute }}'</span>
              <span
                v-if="EVENT_ICONS[event.type]"
                class="material-symbols-outlined text-[16px]"
                role="img"
                :aria-label="t(EVENT_LABELS[event.type] ?? '')"
              >
                {{ EVENT_ICONS[event.type] }}
              </span>
              <span
                v-else
                class="w-2.5 h-3.5 rounded-[2px]"
                :class="event.type === 'red_card' ? 'bg-red-600' : 'bg-yellow-400'"
                role="img"
                :aria-label="t(EVENT_LABELS[event.type] ?? '')"
              />
              <RouterLink
                v-if="event.playerId && playerNames[event.playerId]"
                :to="{ name: 'player', params: { id: event.playerId } }"
                class="truncate hover:text-primary hover:underline"
                @click="$emit('close')"
              >
                {{ playerNames[event.playerId] }}
              </RouterLink>
              <span v-else>—</span>
              <span
                v-if="event.relatedPlayerId && playerNames[event.relatedPlayerId]"
                class="truncate text-on-surface-variant"
              >
                {{ relatedText(event) }}
              </span>
            </li>
          </ol>
        </section>

        <MatchLineups
          v-if="details"
          :match="details"
          :clubs="clubs"
          :player-names="playerNames"
          @leave="$emit('close')"
        />

        <section class="flex flex-col gap-2">
          <h3 class="font-headline-sm text-sm text-on-surface">{{ t('match.matchStats') }}</h3>
          <div
            v-for="row in statRows"
            :key="row.label"
            class="grid grid-cols-[48px_1fr_48px] items-center gap-3 text-xs"
          >
            <span class="font-data-mono font-bold text-on-surface">{{ row.home }}</span>
            <div class="flex flex-col gap-1">
              <span class="text-center text-on-surface-variant">{{ row.label }}</span>
              <div class="flex h-1.5 rounded-full overflow-hidden bg-surface-container-highest">
                <div class="bg-tertiary-container" :style="{ width: `${row.homePct}%` }" />
                <div class="bg-primary ml-auto" :style="{ width: `${row.awayPct}%` }" />
              </div>
            </div>
            <span class="font-data-mono font-bold text-on-surface text-right">{{ row.away }}</span>
          </div>
        </section>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { Club, DetailedMatch, Match, MatchEvent } from '@eleven/shared-types'
import matchesRepo from '@/db/repositories/matchesRepo'
import playersRepo from '@/db/repositories/playersRepo'
import ClubCrest from '@/components/app/ClubCrest.vue'
import MatchLineups from '@/components/fixtures/MatchLineups.vue'

const EVENT_ICONS: Partial<Record<MatchEvent['type'], string>> = {
  goal: 'sports_soccer',
  substitution: 'swap_vert',
  injury: 'personal_injury',
}
const EVENT_LABELS: Partial<Record<MatchEvent['type'], string>> = {
  goal: 'match.postMatch.actionGoal',
  yellow_card: 'match.postMatch.actionYellowCard',
  red_card: 'match.postMatch.actionRedCard',
  substitution: 'match.postMatch.actionSub',
  injury: 'match.postMatch.actionInjury',
}

const props = defineProps<{
  match: Match
  clubs: Record<string, Club>
  /** Competition, round and date. */
  subtitle: string
}>()

const emit = defineEmits<{ close: [] }>()

const { t } = useI18n()
const closeButton = ref<HTMLButtonElement>()
/** What happened on the pitch, saved apart from the match. */
const details = shallowRef<DetailedMatch>()
const playerNames = ref<Record<string, string>>({})

const sides = computed(() => [
  { key: 'home', clubId: props.match.homeClubId },
  { key: 'away', clubId: props.match.awayClubId },
])

const keyEvents = computed(() =>
  (details.value?.events ?? [])
    .filter((event) => EVENT_LABELS[event.type])
    .sort((a, b) => a.minute - b.minute),
)

function relatedText({ type, relatedPlayerId }: MatchEvent): string {
  const name = playerNames.value[relatedPlayerId ?? ''] ?? ''
  return type === 'goal'
    ? `(${t('match.postMatch.assistBy', { name })})`
    : t('calendar.changedFor', { name })
}

const statRows = computed(() => {
  const s = details.value?.stats
  if (!s) return []
  const row = (
    label: string,
    home: number,
    away: number,
    format: (value: number) => string = String,
  ) => {
    const total = home + away
    return {
      label,
      home: format(home),
      away: format(away),
      homePct: total ? (home / total) * 100 : 0,
      awayPct: total ? (away / total) * 100 : 0,
    }
  }
  return [
    row(t('calendar.stats.possession'), s.homePossession, s.awayPossession, (v) => `${Math.round(v)}%`),
    row(t('calendar.stats.shots'), s.homeShots, s.awayShots),
    row(t('calendar.stats.shotsOnTarget'), s.homeShotsOnTarget, s.awayShotsOnTarget),
    row(t('calendar.stats.expectedGoals'), s.homexG, s.awayxG, (v) => v.toFixed(1)),
    ...(s.homePasses !== undefined && s.awayPasses !== undefined
      ? [
          row(t('match.statLabels.passes'), s.homePasses, s.awayPasses),
          row(t('match.statLabels.corners'), s.homeCorners ?? 0, s.awayCorners ?? 0),
          row(t('match.statLabels.tackles'), s.homeTackles ?? 0, s.awayTackles ?? 0),
        ]
      : []),
    row(t('calendar.stats.fouls'), s.homeFouls, s.awayFouls),
  ]
})

watch(
  () => props.match.id,
  async (id) => {
    const match = await matchesRepo.getWithDetails(id)
    if (id !== props.match.id || !match) return
    const players = await playersRepo.getByIds([
      ...new Set(
        [...(match.playerPerformances ?? []), ...match.events].flatMap(({ playerId }) =>
          playerId ? [playerId] : [],
        ),
      ),
    ])
    playerNames.value = Object.fromEntries(
      players.map((player) => [player.id, player.displayName || player.name]),
    )
    details.value = match
  },
  { immediate: true },
)

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') emit('close')
}
onMounted(() => {
  closeButton.value?.focus()
  window.addEventListener('keydown', onKeydown)
})
onUnmounted(() => window.removeEventListener('keydown', onKeydown))
</script>
