<template>
  <section
    class="flex flex-col min-h-0 rounded-2xl bg-surface-container-low border border-outline-variant/15 p-2.5"
    data-testid="match-team-panel"
  >
    <SegmentedControl v-model="side" :options="options" />
    <div
      class="grid grid-cols-[2.25rem_minmax(0,1fr)_5.25rem_2.25rem] items-center gap-2 px-1.5 pt-2 pb-1 text-[10px] font-bold uppercase text-outline"
    >
      <span />
      <span>{{ t('match.screen.player') }}</span>
      <span>{{ t('match.screen.condition') }}</span>
      <span class="text-center">{{ t('match.screen.rating') }}</span>
    </div>
    <ul class="flex-1 min-h-0 overflow-y-auto flex flex-col">
      <li v-for="row in rows" :key="row.id" class="flex flex-1 min-h-[26px] max-h-10">
        <component
          :is="isSelectable(row) ? 'button' : 'div'"
          :type="isSelectable(row) ? 'button' : undefined"
          class="w-full grid grid-cols-[2.25rem_minmax(0,1fr)_5.25rem_2.25rem] items-center gap-2 px-1.5 rounded-lg text-left text-xs border-t border-outline-variant/10"
          :class="[
            row.hasLeft ? 'opacity-50' : '',
            isSelectable(row) ? 'hover:bg-surface-container-high cursor-pointer' : '',
          ]"
          :title="isSelectable(row) ? t('match.screen.changePlayer', { player: row.name }) : undefined"
          @click="isSelectable(row) && $emit('select-player', row.id)"
        >
          <PositionBadge :position="row.position" size="xs" />
          <span class="flex items-center gap-1 min-w-0">
            <span class="truncate font-semibold text-on-surface">{{ row.name }}</span>
            <span
              v-for="mark in marksOf(row)"
              :key="mark.icon + mark.label"
              class="material-symbols-outlined material-symbols-filled text-[14px] shrink-0"
              :class="mark.color"
              :title="mark.label"
              :aria-label="mark.label"
              >{{ mark.icon }}</span
            >
          </span>
          <ConditionMeter v-if="row.condition !== null" :condition="row.condition" />
          <span v-else class="text-outline text-center">—</span>
          <RatingBadge class="text-center" :rating="row.rating" :title="row.defending || undefined" />
        </component>
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import ConditionMeter from '@/components/app/ConditionMeter.vue'
import PositionBadge from '@/components/app/PositionBadge.vue'
import RatingBadge from '@/components/app/RatingBadge.vue'
import SegmentedControl from '@/components/app/SegmentedControl.vue'
import type { MatchPlayerRow } from '@/composables/useMatchTeams'

const props = defineProps<{
  managedName: string
  opponentName: string
  managedRows: MatchPlayerRow[]
  opponentRows: MatchPlayerRow[]
  canChange: boolean
}>()

defineEmits<{ 'select-player': [playerId: string] }>()

const { t } = useI18n()
const side = ref<'managed' | 'opponent'>('managed')

const options = computed(() => [
  { id: 'managed' as const, label: props.managedName },
  { id: 'opponent' as const, label: props.opponentName },
])
const rows = computed(() => (side.value === 'managed' ? props.managedRows : props.opponentRows))

const isSelectable = (row: MatchPlayerRow) =>
  props.canChange && side.value === 'managed' && !row.hasLeft

function marksOf(row: MatchPlayerRow) {
  return [
    ...Array.from({ length: row.goals }, (_, index) => ({
      icon: 'sports_soccer',
      color: 'text-on-surface',
      label: t('match.screen.goal', { number: index + 1 }),
    })),
    ...(row.isSentOff
      ? [{ icon: 'style', color: 'text-error', label: t('match.cards.red') }]
      : row.yellowCards
        ? [{ icon: 'style', color: 'text-tertiary-container', label: t('match.cards.yellow') }]
        : []),
    ...(row.isInjured
      ? [{ icon: 'medical_services', color: 'text-error', label: t('match.postMatch.actionInjury') }]
      : []),
    ...(row.cameOn
      ? [{ icon: 'arrow_upward', color: 'text-primary', label: t('match.screen.cameOn') }]
      : []),
    ...(row.hasLeft && !row.isSentOff
      ? [{ icon: 'arrow_downward', color: 'text-outline', label: t('match.screen.left') }]
      : []),
  ]
}
</script>
