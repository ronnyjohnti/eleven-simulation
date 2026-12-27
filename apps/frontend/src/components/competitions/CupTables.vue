<template>
  <div class="flex flex-col gap-6">
    <section v-for="phase in phases" :key="phase.round" class="flex flex-col gap-3">
      <div class="flex flex-wrap items-baseline justify-between gap-3">
        <h2 class="font-headline-sm text-base text-on-surface">{{ roundLabel(phase.round) }}</h2>
        <ul class="flex flex-wrap gap-4 text-xs text-on-surface-variant">
          <li
            v-for="zone in phase.zones"
            :key="zone.first"
            class="border-l-4 pl-2"
            :class="zone.color"
          >
            {{ zoneText(zone) }}
          </li>
        </ul>
      </div>
      <div class="grid grid-cols-1 gap-5" :class="{ 'xl:grid-cols-2': phase.tables.length > 1 }">
        <SectionPanel
          v-for="table in phase.tables"
          :key="table.group"
          :title="
            phase.tables.length > 1
              ? t('competitions.group', { name: groupName(table.group) })
              : t('standings.title')
          "
          icon="leaderboard"
        >
          <CompetitionTable
            :compact="phase.tables.length > 1"
            all-rows
            :competition="table.competition"
            :matches="table.matches"
            :clubs="clubs"
            :zones="NO_ZONES"
            :phase-zones="phase.zones"
            :own-club-id="ownClubId"
          />
        </SectionPanel>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Club, Competition, Match } from '@eleven/shared-types'
import SectionPanel from '@/components/app/SectionPanel.vue'
import CompetitionTable from './CompetitionTable.vue'
import { cupPhaseTables, type PhaseZone } from '@/utils/cupTables'

const NO_ZONES = { promotion: 0, relegation: 0, continental: 0 }

const props = defineProps<{
  competition: Competition
  matches: Match[]
  clubs: Record<string, Club>
  ownClubId: string
  roundLabel: (round: number) => string
}>()

const { t } = useI18n()

const phases = computed(() => cupPhaseTables(props.competition, props.matches))

const groupName = (group: number) => (group < 26 ? String.fromCharCode(65 + group) : group + 1)

function zoneText({ best, phase }: PhaseZone): string {
  const name = props.roundLabel(phase)
  return best
    ? t('competitions.bestQualify', { count: best, phase: name })
    : t('competitions.qualify', { phase: name })
}
</script>
