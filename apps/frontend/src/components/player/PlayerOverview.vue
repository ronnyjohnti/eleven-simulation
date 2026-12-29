<template>
  <div class="flex flex-col gap-5">
    <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      <KpiTile v-for="tile in tiles" :key="tile.label" v-bind="tile" />
    </div>
    <div class="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
      <PlayerAttributesRadar
        :attributes="player.attributes"
        :is-goalkeeper="player.positions[0]?.code === 'GK'"
      />
      <div class="flex flex-col gap-5 min-w-0">
        <SectionPanel :title="t('player.overview.season')" icon="calendar_month">
          <dl v-if="season" class="grid grid-cols-3 gap-3">
            <div
              v-for="number in numbers"
              :key="number.label"
              class="flex flex-col items-center gap-1 p-3 rounded-lg bg-surface-container text-center"
            >
              <dd class="font-data-mono text-2xl font-bold text-on-surface">{{ number.value }}</dd>
              <dt class="text-xs text-on-surface-variant">{{ number.label }}</dt>
            </div>
          </dl>
          <p v-else class="text-sm text-on-surface-variant">{{ t('player.overview.noMatches') }}</p>
          <p v-if="form.matches > 0" class="text-sm text-on-surface-variant">{{ formText }}</p>
        </SectionPanel>
        <PlayerDevelopmentCard v-if="developmentClub" :player="player" :club="developmentClub" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Club, Player, PlayerHistoryEntry } from '@eleven/shared-types'
import { getPlayerForm, historyBySeason, sumHistory } from '@eleven/simulation-engine'
import KpiTile from '@/components/app/KpiTile.vue'
import SectionPanel from '@/components/app/SectionPanel.vue'
import { formatMonthYear } from '@/utils/formatters'
import { formatPlayerWage } from '@/utils/gameText'
import { formatMoney } from '@/utils/money'
import { formEffectText, recentFormText } from '@/utils/playerForm'
import PlayerAttributesRadar from './PlayerAttributesRadar.vue'
import PlayerDevelopmentCard from './PlayerDevelopmentCard.vue'

const props = defineProps<{
  player: Player
  history: PlayerHistoryEntry[]
  /** The season that the league of his club is playing. */
  seasonId: string
  /** The club of the player, when it is the one of the manager: only then it knows how he grows. */
  developmentClub: Club | null
}>()

const { t, locale } = useI18n()

const form = computed(() => getPlayerForm(props.player))
const formText = computed(() => recentFormText(form.value, locale.value))

const season = computed(() => {
  const entries = historyBySeason(props.history).find(
    ({ seasonId }) => seasonId === props.seasonId,
  )?.entries
  return entries ? sumHistory(entries) : null
})
const numbers = computed(() => {
  const totals = season.value
  if (!totals) return []
  return [
    { label: t('player.overview.matches'), value: totals.appearances },
    { label: t('player.overview.goals'), value: totals.goals },
    { label: t('player.overview.assists'), value: totals.assists },
    { label: t('player.avgRating'), value: totals.averageRating.toFixed(1) },
    { label: t('player.overview.yellowCards'), value: totals.yellowCards },
    { label: t('player.overview.redCards'), value: totals.redCards },
  ]
})

const tiles = computed(() => {
  const { player } = props
  const contract = player.clubId ? formatMonthYear(player.contractUntil, locale.value) : '—'
  return [
    {
      label: t('player.marketValue'),
      icon: 'sell',
      value: formatMoney(player.value),
      ...(form.value.matches > 0 ? { hint: formEffectText(form.value) } : {}),
    },
    {
      label: t('player.monthlySalary'),
      icon: 'payments',
      value: player.clubId ? formatPlayerWage(player) : '—',
    },
    { label: t('player.contractUntil'), icon: 'history_edu', value: contract },
    { label: t('player.overview.awards'), icon: 'emoji_events', value: player.awards?.length ?? 0 },
  ]
})
</script>
