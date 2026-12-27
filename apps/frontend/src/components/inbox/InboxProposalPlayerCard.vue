<template>
  <SectionPanel :title="t('inbox.playerCard.title')" icon="person">
    <PlayerCell :player="player">
      {{ t('squad.kpi.ageYears', { age: player.age }) }} •
      {{ t('inbox.playerCard.condition', { pct: Math.round(player.fitness) }) }}
    </PlayerCell>
    <dl class="grid grid-cols-2 gap-3 bg-surface-container-lowest p-3 rounded-lg">
      <div v-for="fact in facts" :key="fact.label">
        <dt class="text-[11px] text-on-surface-variant">{{ fact.label }}</dt>
        <dd class="font-data-mono text-xs font-bold text-on-surface">{{ fact.value }}</dd>
      </div>
    </dl>
  </SectionPanel>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Player } from '@eleven/shared-types'
import PlayerCell from '@/components/app/PlayerCell.vue'
import SectionPanel from '@/components/app/SectionPanel.vue'
import { formatMonthYear } from '@/utils/formatters'
import { formatMonthlyWage } from '@/utils/gameText'
import { formatMoney } from '@/utils/money'

const props = defineProps<{ player: Player; seasonLabel: string }>()

const { t, locale } = useI18n()

const facts = computed(() => [
  { label: t('inbox.playerCard.marketValue'), value: formatMoney(props.player.value) },
  { label: t('inbox.playerCard.currentSalary'), value: formatMonthlyWage(props.player.salary) },
  {
    label: t('inbox.playerCard.contractUntil'),
    value: formatMonthYear(props.player.contractUntil, locale.value),
  },
  {
    label: t('inbox.playerCard.matchesSeason', { season: props.seasonLabel }),
    value: String(
      props.player.history
        .filter((entry) => props.seasonLabel.startsWith(entry.seasonId))
        .reduce((total, entry) => total + entry.appearances, 0),
    ),
  },
])
</script>
