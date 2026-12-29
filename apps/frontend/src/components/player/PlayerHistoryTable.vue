<template>
  <SectionPanel :title="t('player.seasonHistory')" icon="table_chart">
    <div v-if="rows.length > 0" class="overflow-x-auto">
      <table class="w-full text-left border-collapse text-body-sm font-body-sm">
        <thead>
          <tr
            class="border-b border-outline-variant bg-surface-container-high text-on-surface-variant text-label-xs font-label-xs uppercase tracking-wider"
          >
            <th class="py-2.5 px-3">{{ t('player.season') }}</th>
            <th class="py-2.5 px-3">{{ t('player.club') }}</th>
            <th class="py-2.5 px-3">{{ t('player.competition') }}</th>
            <th v-for="column in COLUMNS" :key="column" class="py-2.5 px-2 text-center">
              {{ t(`player.${column}`) }}
            </th>
            <th class="py-2.5 px-3 text-right">{{ t('player.avgRating') }}</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-outline-variant/30 text-on-surface">
          <tr
            v-for="row in rows"
            :key="row.key"
            :class="row.isTotal ? 'bg-surface-container font-bold' : 'hover:bg-surface-container'"
          >
            <td class="py-2.5 px-3 text-primary font-semibold font-data-mono">{{ row.season }}</td>
            <td class="py-2.5 px-3">
              <RouterLink
                v-if="row.clubId"
                :to="{ name: 'club', params: { id: row.clubId } }"
                class="flex items-center gap-2 hover:text-primary"
              >
                <ClubCrest
                  :club="clubsById.get(row.clubId)"
                  :club-id="row.clubId"
                  :size="20"
                />
                <span class="truncate max-w-[220px]">
                  {{ clubsById.get(row.clubId)?.name ?? '—' }}
                </span>
              </RouterLink>
            </td>
            <td class="py-2.5 px-3 text-on-surface-variant">{{ row.competition }}</td>
            <td
              v-for="column in COLUMNS"
              :key="column"
              class="py-2.5 px-2 text-center font-data-mono"
            >
              {{ row.totals[column] }}
            </td>
            <td class="py-2.5 px-3 text-right"><RatingBadge :rating="row.totals.averageRating" /></td>
          </tr>
        </tbody>
      </table>
    </div>
    <p v-else class="p-6 text-center text-outline text-body-sm">{{ t('player.noHistory') }}</p>
  </SectionPanel>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { Club, PlayerHistoryEntry } from '@eleven/shared-types'
import { historyBySeason, sumHistory, type PlayerTotals } from '@eleven/simulation-engine'
import ClubCrest from '@/components/app/ClubCrest.vue'
import RatingBadge from '@/components/app/RatingBadge.vue'
import SectionPanel from '@/components/app/SectionPanel.vue'

const props = defineProps<{
  history: PlayerHistoryEntry[]
  clubs: Club[]
  competitionNames: Map<string, string>
}>()

const { t } = useI18n()
const clubsById = computed(() => new Map(props.clubs.map((club) => [club.id, club])))

const COLUMNS = ['appearances', 'goals', 'assists', 'yellowCards', 'redCards'] as const

interface Row {
  key: string
  season: string
  clubId: string | null
  competition: string
  totals: PlayerTotals
  isTotal: boolean
}

/** A line for each club and competition, and the sum of the seasons that have more than one. */
const rows = computed<Row[]>(() => {
  const seasons = historyBySeason(props.history)
  const lines = seasons.flatMap(({ seasonId, entries }): Row[] => [
    ...entries.map((entry, index) => ({
      key: `${seasonId}:${index}`,
      season: seasonId,
      clubId: entry.clubId,
      competition: entry.competitionId
        ? (props.competitionNames.get(entry.competitionId) ?? '—')
        : t('player.allCompetitions'),
      totals: sumHistory([entry]),
      isTotal: false,
    })),
    ...(entries.length > 1
      ? [
          {
            key: `${seasonId}:total`,
            season: seasonId,
            clubId: null,
            competition: t('player.allCompetitions'),
            totals: sumHistory(entries),
            isTotal: true,
          },
        ]
      : []),
  ])
  if (seasons.length < 2) return lines
  return [
    ...lines,
    {
      key: 'career',
      season: t('player.careerTotal'),
      clubId: null,
      competition: t('player.allCompetitions'),
      totals: sumHistory(props.history),
      isTotal: true,
    },
  ]
})
</script>
