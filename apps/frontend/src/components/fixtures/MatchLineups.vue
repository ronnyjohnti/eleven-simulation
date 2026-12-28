<template>
  <section class="flex flex-col gap-2">
    <h3 class="font-headline-sm text-sm text-on-surface">{{ t('calendar.lineups') }}</h3>
    <p v-if="sides.every(({ starters }) => starters.length === 0)" class="text-xs text-on-surface-variant">
      {{ t('calendar.noLineups') }}
    </p>
    <div v-else class="grid sm:grid-cols-2 gap-4">
      <div v-for="side in sides" :key="side.key" class="flex flex-col gap-1 min-w-0">
        <p class="text-xs font-bold text-on-surface-variant truncate">
          {{ side.name }} • {{ side.formation }}
        </p>
        <ul class="flex flex-col divide-y divide-outline-variant/20">
          <li
            v-for="row in side.starters"
            :key="row.id"
            class="flex items-center gap-2 py-1 text-xs text-on-surface"
          >
            <PositionBadge class="w-10 shrink-0" :position="row.position" size="xs" />
            <RouterLink
              :to="{ name: 'player', params: { id: row.id } }"
              class="truncate flex-1 hover:text-primary hover:underline"
              @click="$emit('leave')"
            >
              {{ nameOf(row.id) }}
            </RouterLink>
            <RatingBadge :rating="row.rating" />
          </li>
        </ul>
        <template v-if="side.bench.length > 0">
          <p class="text-[11px] font-bold text-on-surface-variant mt-1">{{ t('calendar.cameOn') }}</p>
          <ul class="flex flex-col divide-y divide-outline-variant/20">
            <li
              v-for="row in side.bench"
              :key="row.id"
              class="flex items-center gap-2 py-1 text-xs text-on-surface"
            >
              <span class="w-10 shrink-0 font-data-mono text-on-surface-variant">{{ row.minute }}'</span>
              <span class="truncate flex-1">
                <RouterLink
                  :to="{ name: 'player', params: { id: row.id } }"
                  class="hover:text-primary hover:underline"
                  @click="$emit('leave')"
                >
                  {{ nameOf(row.id) }}
                </RouterLink>
                <span v-if="row.replaced" class="text-on-surface-variant">
                  {{ t('calendar.changedFor', { name: nameOf(row.replaced) }) }}
                </span>
              </span>
              <RatingBadge :rating="row.rating" />
            </li>
          </ul>
        </template>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { Club, DetailedMatch } from '@eleven/shared-types'
import PositionBadge from '@/components/app/PositionBadge.vue'
import RatingBadge from '@/components/app/RatingBadge.vue'

const props = defineProps<{
  match: DetailedMatch
  clubs: Record<string, Club>
  playerNames: Record<string, string>
}>()
defineEmits<{ leave: [] }>()

const { t } = useI18n()

const nameOf = (id: string) => props.playerNames[id] ?? '—'
const ratings = computed(
  () => new Map((props.match.playerPerformances ?? []).map((item) => [item.playerId, item.rating])),
)

const sides = computed(() =>
  (['home', 'away'] as const).map((key) => {
    const clubId = key === 'home' ? props.match.homeClubId : props.match.awayClubId
    const { formation, lineup } = props.match.tactics[key]
    return {
      key,
      formation,
      name: props.clubs[clubId]?.name ?? clubId,
      starters: lineup.flatMap(({ playerId, position }) =>
        playerId ? [{ id: playerId, position, rating: ratings.value.get(playerId) ?? null }] : [],
      ),
      bench: props.match.events.flatMap((event) =>
        event.type === 'substitution' && event.clubId === clubId && event.playerId
          ? [
              {
                id: event.playerId,
                minute: event.minute,
                replaced: event.relatedPlayerId,
                rating: ratings.value.get(event.playerId) ?? null,
              },
            ]
          : [],
      ),
    }
  }),
)
</script>
