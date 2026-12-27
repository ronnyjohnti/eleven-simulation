<template>
  <div class="flex flex-col gap-3">
    <div v-if="!compact" class="flex items-center gap-2">
      <button
        v-for="option in SIDES"
        :key="option"
        type="button"
        :aria-pressed="side === option"
        class="px-3 py-1.5 rounded-lg text-xs font-label-md transition-colors cursor-pointer"
        :class="
          side === option
            ? 'bg-primary text-on-primary'
            : 'bg-surface-container-high text-on-surface-variant hover:text-on-surface'
        "
        @click="side = option"
      >
        {{ t(`competitions.table.${option}`) }}
      </button>
    </div>

    <div class="overflow-x-auto">
      <table class="standings-table w-full text-sm" :class="compact ? '' : 'min-w-[760px]'">
        <thead>
          <tr
            class="text-on-surface-variant text-[11px] uppercase tracking-wider border-b border-outline-variant/30"
          >
            <th class="py-2 pl-3 text-left w-14">{{ t('standings.columns.position') }}</th>
            <th class="py-2 text-left">{{ t('standings.columns.club') }}</th>
            <th v-for="column in columns" :key="column.key" class="py-2 px-2 text-center">
              {{ t(`standings.columns.${column.key}`) }}
            </th>
            <th v-if="!compact" class="py-2 px-2 text-center">{{ t('competitions.table.form') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="{ row, rank } in visibleRows"
            :key="row.clubId"
            class="border-b border-outline-variant/10 text-on-surface"
            :class="row.clubId === ownClubId ? 'bg-primary/10 font-semibold' : 'hover:bg-surface-container'"
          >
            <td class="py-2 pl-3 border-l-4" :class="zoneColor(rank)">
              <span class="inline-flex items-center gap-1 font-data-mono">
                {{ rank }}
                <span
                  v-if="!compact && side === 'all' && changes[row.clubId]"
                  class="text-[10px]"
                  :class="changes[row.clubId]! > 0 ? 'text-primary' : 'text-error'"
                  :title="t('competitions.table.rankChange')"
                >
                  {{ changes[row.clubId]! > 0 ? '▲' : '▼' }}{{ Math.abs(changes[row.clubId]!) }}
                </span>
              </span>
            </td>
            <td class="py-2 pr-2">
              <RouterLink
                :to="{ name: 'club', params: { id: row.clubId } }"
                class="flex items-center gap-2 hover:text-primary"
              >
                <ClubCrest :club="clubs[row.clubId]" :club-id="row.clubId" :size="22" />
                <span>{{ clubs[row.clubId]?.name ?? row.clubId }}</span>
              </RouterLink>
            </td>
            <td
              v-for="column in columns"
              :key="column.key"
              class="py-2 px-2 text-center font-data-mono"
              :class="{ 'font-bold': column.key === 'points' }"
            >
              {{ column.value(row) }}
            </td>
            <td v-if="!compact" class="py-2 px-2 text-center whitespace-nowrap">
              <FormGuide :outcomes="formOf(row.clubId)" />
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <ul
      v-if="!compact && !phaseZones && legend.length > 0"
      class="flex flex-wrap gap-4 text-xs text-on-surface-variant"
    >
      <li v-for="zone in legend" :key="zone" class="flex items-center gap-2 border-l-4 pl-2" :class="ZONE_COLORS[zone]">
        {{ t(`competitions.zones.${zone}`) }}
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { Club, Competition, Match, Standing } from '@eleven/shared-types'
import type { StandingZones } from '@/composables/useCompetitionCenter'
import ClubCrest from '@/components/app/ClubCrest.vue'
import FormGuide from '@/components/fixtures/FormGuide.vue'
import type { PhaseZone } from '@/utils/cupTables'
import { rankChanges, standingsBySide, type StandingsSide } from '@/utils/competitionStats'
import { isHomeClub, matchOutcome, recentMatches } from '@/utils/fixtures'

type Zone = 'promotion' | 'continental' | 'relegation' | 'none'
type ColumnKey =
  | 'played'
  | 'won'
  | 'drawn'
  | 'lost'
  | 'goalsFor'
  | 'goalsAgainst'
  | 'goalDiff'
  | 'points'

const SIDES: StandingsSide[] = ['all', 'home', 'away']
const COMPACT_ROWS = 6
const ZONE_COLORS: Record<Zone, string> = {
  promotion: 'border-l-primary',
  continental: 'border-l-secondary',
  relegation: 'border-l-error',
  none: 'border-l-transparent',
}

const props = defineProps<{
  competition: Competition
  matches: Match[]
  clubs: Record<string, Club>
  zones: StandingZones
  ownClubId: string
  /** Places that qualify in a cup, in place of the zones of a league. */
  phaseZones?: PhaseZone[] | undefined
  /** Short version: the leaders and the managed club, with fewer columns. */
  compact?: boolean
  /** Keeps every club in the short version. */
  allRows?: boolean
}>()

const { t } = useI18n()

const side = ref<StandingsSide>('all')

const signed = (value: number) => (value > 0 ? `+${value}` : String(value))
const ALL_COLUMNS: { key: ColumnKey; value: (row: Standing) => string | number }[] = [
  { key: 'played', value: (row) => row.played },
  { key: 'won', value: (row) => row.won },
  { key: 'drawn', value: (row) => row.drawn },
  { key: 'lost', value: (row) => row.lost },
  { key: 'goalsFor', value: (row) => row.goalsFor },
  { key: 'goalsAgainst', value: (row) => row.goalsAgainst },
  { key: 'goalDiff', value: (row) => signed(row.goalsFor - row.goalsAgainst) },
  { key: 'points', value: (row) => row.points },
]
const columns = computed(() =>
  props.compact
    ? ALL_COLUMNS.filter(({ key }) => ['played', 'goalDiff', 'points'].includes(key))
    : ALL_COLUMNS,
)

const rows = computed(() =>
  standingsBySide(props.competition, props.matches, side.value).map((row, index) => ({
    row,
    rank: index + 1,
  })),
)
const visibleRows = computed(() => {
  if (!props.compact || props.allRows) return rows.value
  const own = rows.value.find(({ row }) => row.clubId === props.ownClubId)
  const top = rows.value.slice(0, COMPACT_ROWS)
  return own && own.rank > COMPACT_ROWS ? [...top.slice(0, -1), own] : top
})
const changes = computed(() => rankChanges(props.competition, props.matches))

const legend = computed(() =>
  (['promotion', 'continental', 'relegation'] as const).filter((zone) => props.zones[zone] > 0),
)

function zoneColor(rank: number): string {
  if (!props.phaseZones) return ZONE_COLORS[zoneOf(rank)]
  const zone = props.phaseZones.find(({ first, last }) => rank >= first && rank <= last)
  return zone?.color ?? ZONE_COLORS.none
}

function zoneOf(rank: number): Zone {
  if (side.value !== 'all') return 'none'
  if (rank <= props.zones.promotion) return 'promotion'
  if (rank <= props.zones.continental) return 'continental'
  return rank > rows.value.length - props.zones.relegation ? 'relegation' : 'none'
}

function formOf(clubId: string) {
  const matches =
    side.value === 'all'
      ? props.matches
      : props.matches.filter((match) => isHomeClub(match, clubId) === (side.value === 'home'))
  return recentMatches(matches, clubId).flatMap((match) => matchOutcome(match, clubId) ?? [])
}
</script>
