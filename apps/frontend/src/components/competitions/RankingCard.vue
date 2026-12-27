<template>
  <CompetitionPanel :title="title" :icon="icon">
    <p v-if="rows.length === 0" class="py-4 text-center text-xs text-on-surface-variant">
      {{ t('competitions.stats.empty') }}
    </p>
    <ol v-else class="flex flex-col">
      <li
        v-for="(row, index) in visibleRows"
        :key="row.id"
        class="flex items-center gap-2.5 py-1.5 border-b border-outline-variant/10 last:border-b-0 text-sm text-on-surface min-w-0"
        :class="{ 'bg-primary/10 rounded-lg px-1.5': row.clubId === ownClubId }"
      >
        <span class="w-5 text-right font-data-mono text-xs text-on-surface-variant">
          {{ index + 1 }}
        </span>
        <PlayerPhoto v-if="row.isPlayer" :player-id="row.id" :name="row.name" :size="28" />
        <ClubCrest v-else :club="clubs[row.id]" :club-id="row.id" :size="24" />
        <span class="flex flex-col min-w-0 flex-1">
          <RouterLink
            :to="{ name: row.isPlayer ? 'player' : 'club', params: { id: row.id } }"
            class="truncate font-semibold hover:text-primary"
          >
            {{ row.name }}
          </RouterLink>
          <span class="truncate text-[11px] text-on-surface-variant">{{ row.detail }}</span>
        </span>
        <strong class="font-data-mono text-base">{{ row.value }}</strong>
      </li>
    </ol>
    <button
      v-if="rows.length > SHORT_LIST"
      type="button"
      class="self-center text-xs text-secondary hover:underline cursor-pointer"
      @click="expanded = !expanded"
    >
      {{ t(expanded ? 'competitions.stats.showLess' : 'competitions.stats.showMore') }}
    </button>
  </CompetitionPanel>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { Club } from '@eleven/shared-types'
import ClubCrest from '@/components/app/ClubCrest.vue'
import PlayerPhoto from '@/components/app/PlayerPhoto.vue'
import CompetitionPanel from './CompetitionPanel.vue'

export interface RankingRow {
  id: string
  name: string
  clubId: string | null
  isPlayer: boolean
  detail: string
  value: string | number
}

const SHORT_LIST = 5
const LONG_LIST = 20

const props = defineProps<{
  title: string
  icon: string
  rows: RankingRow[]
  clubs: Record<string, Club>
  ownClubId: string
}>()

const { t } = useI18n()

const expanded = ref(false)
const visibleRows = computed(() => props.rows.slice(0, expanded.value ? LONG_LIST : SHORT_LIST))
</script>
