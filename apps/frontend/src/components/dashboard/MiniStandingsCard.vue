<template>
  <div class="bg-surface-container-lowest rounded-xl p-5 space-y-4 shadow-md border border-outline-variant/15">
    <!-- Header -->
    <div class="flex items-center justify-between">
      <div class="flex items-center gap-2.5">
        <span class="material-symbols-outlined text-tertiary-container text-[22px]">military_tech</span>
        <span class="font-headline-sm text-base text-on-surface">
          {{ t('dashboard.miniStandings.title') }}
        </span>
      </div>
      <RouterLink
        :to="{ name: 'standings' }"
        class="font-label-xs text-xs text-secondary hover:underline flex items-center gap-0.5"
      >
        {{ t('dashboard.miniStandings.fullTable') }}
        <span class="material-symbols-outlined text-[14px]">chevron_right</span>
      </RouterLink>
    </div>

    <div v-if="displayedRows.length === 0" class="py-6 text-center text-xs text-on-surface-variant">
      {{ t('dashboard.miniStandings.unavailable') }}
    </div>

    <div v-else class="overflow-x-auto">
      <table class="w-full text-left text-xs">
        <thead>
          <tr class="text-outline font-label-xs text-[10px] uppercase border-b border-outline-variant/15">
            <th class="py-2 pl-2">{{ t('dashboard.miniStandings.tableRank') }}</th>
            <th class="py-2">{{ t('dashboard.miniStandings.tableClub') }}</th>
            <th class="py-2 text-center">{{ t('dashboard.miniStandings.tablePlayed') }}</th>
            <th class="py-2 text-center">{{ t('dashboard.miniStandings.tableGoalDiff') }}</th>
            <th class="py-2 text-right pr-2">{{ t('dashboard.miniStandings.tablePoints') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="row in displayedRows"
            :key="row.clubId"
            class="transition-colors"
            :class="
              row.clubId === playerClubId
                ? 'bg-primary/10 text-on-surface font-semibold'
                : 'hover:bg-surface-container-low text-on-surface-variant'
            "
          >
            <td class="py-2.5 pl-2 rounded-l-lg">
              <span
                class="w-5 h-5 rounded-full font-data-mono text-[10px] flex items-center justify-center font-bold"
                :class="
                  row.rank <= 4
                    ? row.clubId === playerClubId
                      ? 'bg-primary text-on-primary'
                      : 'bg-primary/20 text-primary'
                    : 'bg-surface-container-high text-on-surface-variant'
                "
              >
                {{ row.rank }}
              </span>
            </td>
            <td class="py-2.5">
              <RouterLink
                :to="{ name: 'club', params: { id: row.clubId } }"
                class="flex items-center gap-2 hover:underline"
                :class="row.clubId === playerClubId ? 'text-primary font-semibold' : 'text-on-surface'"
              >
                <ClubCrest
                  :club="clubMap[row.clubId]"
                  :club-id="row.clubId"
                  :size="18"
                />
                <span class="truncate max-w-[140px]">
                  {{ clubMap[row.clubId]?.shortName || clubMap[row.clubId]?.name || row.clubId }}
                </span>
              </RouterLink>
            </td>
            <td class="py-2.5 text-center font-data-mono">{{ row.played }}</td>
            <td
              class="py-2.5 text-center font-data-mono"
              :class="row.gd > 0 ? 'text-primary' : row.gd < 0 ? 'text-error' : ''"
            >
              {{ row.gd > 0 ? `+${row.gd}` : row.gd }}
            </td>
            <td
              class="py-2.5 text-right pr-2 rounded-r-lg font-data-mono font-bold"
              :class="row.clubId === playerClubId ? 'text-primary text-sm' : 'text-on-surface'"
            >
              {{ row.points }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div
      v-if="competitionName"
      class="pt-1 flex items-center justify-between text-on-surface-variant font-label-xs text-[11px]"
    >
      <span class="flex items-center gap-1.5">
        <span class="w-2 h-2 rounded-full bg-primary" />
        {{ t('dashboard.miniStandings.g4Zone') }}
      </span>
      <span class="text-outline truncate max-w-[180px]">{{ competitionName }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { Club, Standing } from '@eleven/shared-types'
import ClubCrest from '@/components/app/ClubCrest.vue'

interface Props {
  standings: Standing[]
  clubMap: Record<string, Club>
  playerClubId?: string | null
  competitionName?: string
}

const props = defineProps<Props>()

const { t } = useI18n()

const displayedRows = computed(() => {
  const enriched = props.standings.map((s, idx) => ({
    ...s,
    rank: idx + 1,
    gd: s.goalsFor - s.goalsAgainst,
  }))

  if (enriched.length <= 6) return enriched

  const playerIdx = enriched.findIndex((r) => r.clubId === props.playerClubId)
  if (playerIdx <= 4) {
    return enriched.slice(0, 6)
  }

  // Show top 2 + window around player club
  const start = Math.max(2, playerIdx - 1)
  const end = Math.min(enriched.length, start + 4)
  return [...enriched.slice(0, 2), ...enriched.slice(start, end)]
})
</script>
