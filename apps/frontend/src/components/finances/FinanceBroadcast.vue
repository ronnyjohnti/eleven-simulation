<template>
  <SectionPanel v-if="!broadcast" :title="t('finances.broadcast.title')" icon="live_tv">
    <p class="py-4 text-center text-xs text-on-surface-variant">
      {{ t('finances.broadcast.none') }}
    </p>
  </SectionPanel>
  <div v-else class="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
    <SectionPanel :title="t('finances.broadcast.title')" icon="live_tv">
      <p class="text-xs text-on-surface-variant">
        {{ t(`finances.broadcast.${broadcast.model}Hint`, { league: league?.name ?? '' }) }}
      </p>
      <FactList :facts="facts" />
      <p v-if="broadcast.model === 'individual' && !deal" class="text-sm text-error" role="alert">
        {{ t('finances.alerts.noBroadcast') }}
      </p>
    </SectionPanel>
    <SectionPanel
      v-if="broadcast.model === 'individual'"
      :title="t('finances.broadcast.offers')"
      icon="mark_email_unread"
    >
      <p v-if="deal" class="py-4 text-center text-xs text-on-surface-variant">
        {{ t('finances.broadcast.offersLater', { date: formatGameDate(deal.contractUntil) }) }}
      </p>
      <article
        v-for="offer in offers"
        v-else
        :key="offer.companyName"
        class="flex flex-wrap items-center justify-between gap-3 p-3 rounded-lg bg-surface-container"
      >
        <div class="flex flex-col gap-0.5 min-w-0">
          <strong class="text-sm text-on-surface">{{ offer.companyName }}</strong>
          <span class="text-xs text-on-surface-variant">
            {{ t('finances.sponsorDeals.until', { date: formatGameDate(offer.contractUntil) }) }} •
            {{
              t('finances.broadcast.positionPart', {
                percent: Math.round(offer.positionShare * 100),
              })
            }}
          </span>
        </div>
        <div class="flex items-center gap-4 ml-auto">
          <strong class="font-data-mono text-sm text-on-surface whitespace-nowrap">
            {{ t('finances.sponsorDeals.perYear', { value: formatMoney(offer.yearlyValue) }) }}
          </strong>
          <BaseButton :disabled="busy" @click="$emit('sign', offer)">
            {{ t('finances.sponsorDeals.sign') }}
          </BaseButton>
        </div>
      </article>
    </SectionPanel>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { BroadcastDeal, Club, Competition } from '@eleven/shared-types'
import {
  averagePositionIncome,
  broadcastShares,
  generateBroadcastOffers,
  isBroadcastDealActive,
} from '@eleven/simulation-engine'
import BaseButton from '@/components/base/BaseButton.vue'
import SectionPanel from '@/components/app/SectionPanel.vue'
import FactList from './FactList.vue'
import { formatGameDate } from '@/utils/gameText'
import { formatAmount, formatMoney } from '@/utils/money'

const props = defineProps<{
  club: Club
  league: Competition | undefined
  leagueClubs: Club[]
  date: string
  saveId: string
  busy: boolean
}>()

defineEmits<{ sign: [offer: BroadcastDeal] }>()

const { t } = useI18n()

const broadcast = computed(() => props.league?.rules.broadcast)
const deal = computed(() =>
  isBroadcastDealActive(props.club, props.league, props.date)
    ? props.club.finances.broadcast
    : undefined,
)
const offers = computed(() =>
  props.league
    ? generateBroadcastOffers(props.club, props.league, props.leagueClubs, props.date, props.saveId)
    : [],
)

const facts = computed(() => {
  const { league, club, leagueClubs, date } = props
  if (!league || !broadcast.value) return []
  const fact = (key: string, value: string) => ({ label: t(`finances.broadcast.${key}`), value })
  const position = fact(
    'position',
    formatMoney(averagePositionIncome(club, league, leagueClubs, date)),
  )
  if (broadcast.value.model === 'individual') {
    if (!deal.value) return []
    const { companyName, yearlyValue, positionShare, contractUntil } = deal.value
    return [
      fact('company', companyName),
      fact('yearly', formatMoney(yearlyValue)),
      fact('fixed', formatMoney(yearlyValue * (1 - positionShare))),
      position,
      fact('until', formatGameDate(contractUntil)),
    ]
  }
  const shares = broadcastShares(broadcast.value, league, club, leagueClubs)
  const { currency } = league.rules
  const { total } = broadcast.value
  return [
    fact('total', currency ? formatAmount(total, currency) : formatMoney(total)),
    fact('equal', formatMoney(shares.equal)),
    fact('audience', formatMoney(shares.audience)),
    position,
  ]
})
</script>
