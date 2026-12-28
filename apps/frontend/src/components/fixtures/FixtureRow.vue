<template>
  <div
    class="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 px-3 py-2.5 rounded-lg transition-colors"
    :class="[
      highlighted ? 'bg-primary/10' : 'hover:bg-surface-container',
      played ? 'cursor-pointer' : '',
    ]"
    @click="played && $emit('select', match)"
  >
    <RouterLink
      :to="{ name: 'club', params: { id: match.homeClubId } }"
      class="flex items-center justify-end gap-2 min-w-0 text-sm text-on-surface hover:text-primary"
      :class="{ 'font-bold': winner === match.homeClubId }"
      @click.stop
    >
      <span class="truncate hidden sm:block">{{ clubName(match.homeClubId) }}</span>
      <span class="sm:hidden">{{ clubs[match.homeClubId]?.shortName }}</span>
      <ClubCrest :club="clubs[match.homeClubId]" :club-id="match.homeClubId" :size="22" />
    </RouterLink>

    <button
      v-if="played"
      type="button"
      class="min-w-[64px] px-2 py-1 rounded-lg bg-surface-container-highest text-on-surface font-data-mono text-sm font-bold text-center cursor-pointer hover:text-primary"
      :title="t('calendar.viewMatch')"
      @click.stop="$emit('select', match)"
    >
      {{ match.result?.homeGoals }} – {{ match.result?.awayGoals }}
      <span
        v-if="match.result?.extraTime"
        class="block text-[10px] font-normal text-on-surface-variant"
        :title="t('match.afterExtraTime')"
      >
        {{ t('match.extraTimeShort') }}
      </span>
      <span
        v-if="match.result?.penalties"
        class="block text-[10px] font-normal text-on-surface-variant"
      >
        {{ t('match.penaltyScore', {
            home: match.result.penalties.home,
            away: match.result.penalties.away,
          }) }}
      </span>
    </button>
    <span
      v-else
      class="min-w-[64px] text-center font-data-mono text-xs"
      :class="match.status === 'live' ? 'text-error font-bold' : 'text-on-surface-variant'"
    >
      {{ match.status === 'live' ? t('calendar.live') : t('calendar.vs') }}
    </span>

    <RouterLink
      :to="{ name: 'club', params: { id: match.awayClubId } }"
      class="flex items-center gap-2 min-w-0 text-sm text-on-surface hover:text-primary"
      :class="{ 'font-bold': winner === match.awayClubId }"
      @click.stop
    >
      <ClubCrest :club="clubs[match.awayClubId]" :club-id="match.awayClubId" :size="22" />
      <span class="truncate hidden sm:block">{{ clubName(match.awayClubId) }}</span>
      <span class="sm:hidden">{{ clubs[match.awayClubId]?.shortName }}</span>
    </RouterLink>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { Club, Match } from '@eleven/shared-types'
import ClubCrest from '@/components/app/ClubCrest.vue'
import { winnerId } from '@/utils/fixtures'

const props = defineProps<{
  match: Match
  clubs: Record<string, Club>
  /** Club whose matches stand out. */
  ownClubId?: string | undefined
}>()

defineEmits<{ select: [match: Match] }>()

const { t } = useI18n()

const played = computed(() => props.match.status === 'simulated' && Boolean(props.match.result))
const winner = computed(() => winnerId(props.match))
const highlighted = computed(
  () => props.match.homeClubId === props.ownClubId || props.match.awayClubId === props.ownClubId,
)

function clubName(id: string): string {
  return props.clubs[id]?.name ?? id
}
</script>
