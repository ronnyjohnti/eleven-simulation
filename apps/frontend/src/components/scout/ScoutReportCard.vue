<template>
  <article
    class="bg-surface-container-low rounded-xl border border-outline-variant/15 shadow-sm p-4 flex flex-col gap-3 min-w-0"
  >
    <header class="flex items-start justify-between gap-3">
      <PlayerCell :player="player">
        {{ t('scout.report.age', { age: player.age }) }}
      </PlayerCell>
      <span class="text-[11px] text-on-surface-variant text-right whitespace-nowrap">
        {{ formatGameDate(report.createdAt) }}
      </span>
    </header>

    <div class="grid grid-cols-2 gap-3">
      <div v-for="range in ranges" :key="range.label" class="p-3 rounded-lg bg-surface-container">
        <span class="text-[11px] uppercase font-semibold text-on-surface-variant">
          {{ range.label }}
        </span>
        <strong class="block font-data-mono text-lg text-on-surface">{{ range.value }}</strong>
      </div>
    </div>
    <AttributeBars :attributes="report.knownAttributes" />
    <FactList :facts="facts" />

    <footer class="flex flex-wrap items-center gap-1.5 mt-auto">
      <RowButton
        v-if="!isOwn && !player.retired"
        icon="handshake"
        tone="primary"
        @click="$emit('negotiate')"
      >
        {{ t('scout.actions.negotiate') }}
      </RowButton>
      <RowButton
        v-if="!isOwn"
        :icon="watched ? 'bookmark_remove' : 'bookmark_add'"
        @click="$emit('watch')"
      >
        {{ t(watched ? 'scout.actions.unwatch' : 'scout.actions.watch') }}
      </RowButton>
      <RowButton v-if="canRefresh" icon="refresh" :disabled="busy" @click="$emit('refresh')">
        {{ t('scout.actions.refresh') }}
      </RowButton>
      <RowButton icon="delete" tone="danger" class="ml-auto" @click="$emit('remove')">
        {{ t('scout.actions.remove') }}
      </RowButton>
    </footer>
  </article>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Player } from '@eleven/shared-types'
import AttributeBars from '@/components/app/AttributeBars.vue'
import PlayerCell from '@/components/app/PlayerCell.vue'
import RowButton from '@/components/app/RowButton.vue'
import FactList from '@/components/finances/FactList.vue'
import type { PersistedScoutReport } from '@/stores/useScoutStore'
import { formatCurrencyBRL } from '@/utils/formatters'
import { formatGameDate } from '@/utils/gameText'

const props = defineProps<{
  report: PersistedScoutReport
  player: Player
  clubName: string
  /** Ability of the best player the club has in the same position. */
  bestInSquad: number | null
  isOwn: boolean
  watched: boolean
  canRefresh: boolean
  busy: boolean
}>()
defineEmits<{ negotiate: []; watch: []; refresh: []; remove: [] }>()

const { t } = useI18n()

const ranges = computed(() => [
  { label: t('scout.report.ability'), value: props.report.overallEstimate.join('–') },
  {
    label: t('scout.report.potential'),
    value: props.report.potentialEstimate?.join('–') ?? '—',
  },
])
const facts = computed(() => [
  { label: t('scout.report.club'), value: props.clubName },
  { label: t('scout.report.value'), value: formatCurrencyBRL(props.player.value) },
  {
    label: t('scout.report.wage'),
    value: t('finances.wages.perWeek', { value: formatCurrencyBRL(props.player.salary) }),
  },
  {
    label: t('scout.report.bestInSquad'),
    value: props.bestInSquad === null ? '—' : String(Math.round(props.bestInSquad)),
  },
  { label: t('scout.report.accuracy'), value: `${Math.round(props.report.accuracy)}%` },
])
</script>
