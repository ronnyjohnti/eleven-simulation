<template>
  <SectionPanel :title="t('transfers.clauses.activeTitle')" icon="contract">
    <p v-if="clauses.length === 0" class="text-xs text-on-surface-variant">
      {{ t('transfers.clauses.empty') }}
    </p>
    <ul v-else class="flex flex-col">
      <li
        v-for="clause in clauses"
        :key="clause.id"
        class="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2 border-t first:border-t-0 border-outline-variant/15 text-xs text-on-surface"
      >
        <span class="flex flex-col min-w-0">
          <strong class="text-sm">{{ nameOf(playerNames, clause.offer.playerId) }}</strong>
          <span class="text-on-surface-variant">
            {{ t(`transfers.clauses.types.${clause.type}`) }}
            <template v-if="clause.expiresAt">
              • {{ t('transfers.clauses.until', { date: formatGameDate(clause.expiresAt) }) }}
            </template>
          </span>
        </span>
        <span class="flex flex-col text-right">
          <strong class="font-data-mono text-sm">
            {{ clause.type === 'sellOn' ? `${clause.value}%` : formatOriginalMoney(clause.value, currencyOfDeal(clause.offer.fromClubId, clause.offer.toClubId)) }}
          </strong>
          <span class="text-on-surface-variant">{{ partyText(clause) }}</span>
        </span>
      </li>
    </ul>
  </SectionPanel>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { ActiveClause } from '@eleven/simulation-engine'
import SectionPanel from '@/components/app/SectionPanel.vue'
import { formatGameDate } from '@/utils/gameText'
import { currencyOfDeal, formatOriginalMoney } from '@/utils/money'

const props = defineProps<{
  clauses: ActiveClause[]
  currentClubId: string
  playerNames: Map<string, string>
  clubNames: Map<string, string>
}>()

const { t } = useI18n()
const nameOf = (names: Map<string, string>, id: string) => names.get(id) ?? id

function partyText({ offer }: ActiveClause): string {
  const pays = offer.fromClubId === props.currentClubId
  return t(pays ? 'transfers.clauses.payTo' : 'transfers.clauses.receiveFrom', {
    club: nameOf(props.clubNames, pays ? offer.toClubId : offer.fromClubId),
  })
}
</script>
