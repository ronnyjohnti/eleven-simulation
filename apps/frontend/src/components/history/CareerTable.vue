<template>
  <BaseTable
    :title="t('history.career.title')"
    icon="timeline"
    :count="seasons.length"
    :empty="seasons.length === 0"
  >
    <thead>
      <tr>
        <th>{{ t('history.career.season') }}</th>
        <th>{{ t('history.career.club') }}</th>
        <th>{{ t('history.career.league') }}</th>
        <th class="text-right">{{ t('history.career.position') }}</th>
        <th class="text-right">{{ t('history.career.points') }}</th>
        <th class="text-right">{{ t('history.career.record') }}</th>
        <th class="text-right">{{ t('history.career.goals') }}</th>
        <th>{{ t('history.titles') }}</th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="season in seasons" :key="season.year">
        <td class="whitespace-nowrap">
          <strong class="font-data-mono">{{ season.league ? seasonLabel(season.league) : season.year }}</strong>
          <span v-if="!season.snapshot" class="block text-[11px] text-on-surface-variant">
            {{ t('history.career.current') }}
          </span>
        </td>
        <td>
          <RouterLink
            :to="{ name: 'club', params: { id: season.clubId } }"
            class="flex items-center gap-2 font-semibold hover:text-primary"
          >
            <ClubCrest :club="clubs.get(season.clubId)" :club-id="season.clubId" :size="24" />
            {{ clubs.get(season.clubId)?.shortName ?? season.clubId }}
          </RouterLink>
        </td>
        <td>{{ season.league?.name ?? '—' }}</td>
        <td class="text-right font-data-mono font-semibold">
          {{ season.position ? t('history.career.place', { position: season.position }) : '—' }}
        </td>
        <td class="text-right font-data-mono">{{ season.row?.points ?? '—' }}</td>
        <td class="text-right font-data-mono whitespace-nowrap">
          {{ season.row ? `${season.row.won}-${season.row.drawn}-${season.row.lost}` : '—' }}
        </td>
        <td class="text-right font-data-mono whitespace-nowrap">
          {{ season.row ? `${season.row.goalsFor}:${season.row.goalsAgainst}` : '—' }}
        </td>
        <td>
          <span v-if="season.titles.length === 0" class="text-on-surface-variant">—</span>
          <span
            v-for="title in season.titles"
            v-else
            :key="title"
            class="flex items-center gap-1.5 text-xs font-semibold"
          >
            <span class="material-symbols-outlined text-[16px] text-tertiary">trophy</span>
            {{ title }}
          </span>
        </td>
      </tr>
    </tbody>
  </BaseTable>
</template>

<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { seasonLabel } from '@eleven/simulation-engine'
import { useI18n } from 'vue-i18n'
import type { Club } from '@eleven/shared-types'
import ClubCrest from '@/components/app/ClubCrest.vue'
import BaseTable from '@/components/base/BaseTable.vue'
import type { CareerSeason } from '@/utils/careerHistory'

defineProps<{ seasons: CareerSeason[]; clubs: Map<string, Club> }>()

const { t } = useI18n()
</script>
