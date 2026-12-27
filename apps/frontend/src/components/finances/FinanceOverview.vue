<template>
  <div class="flex flex-col gap-5">
    <FinanceKpis :finances="club.finances" :projection="projection" :debt="debt" />
    <ul v-if="alerts.length" class="flex flex-col gap-2">
      <li
        v-for="alert in alerts"
        :key="alert"
        role="alert"
        class="flex items-center gap-2.5 px-4 py-3 rounded-xl border border-error/40 bg-error/10 text-sm text-on-surface"
      >
        <span class="material-symbols-outlined text-[20px] text-error">warning</span>
        {{ t(`finances.alerts.${alert}`) }}
      </li>
    </ul>

    <div class="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
      <div class="flex flex-col gap-5 min-w-0">
        <SectionPanel :title="t('finances.chart.balance')" icon="show_chart">
          <BalanceChart :points="history" />
        </SectionPanel>
        <SectionPanel :title="t('finances.commitments.title')" icon="event_upcoming">
          <template #action>
            <button
              type="button"
              class="text-xs text-secondary hover:underline cursor-pointer"
              @click="$emit('openTab', 'debts')"
            >
              {{ t('competitions.seeAll') }}
            </button>
          </template>
          <p
            v-if="commitments.length === 0"
            class="py-4 text-center text-xs text-on-surface-variant"
          >
            {{ t('finances.commitments.empty') }}
          </p>
          <ul v-else class="flex flex-col">
            <li
              v-for="item in commitments"
              :key="item.id"
              class="flex items-center justify-between gap-3 py-2 border-b border-outline-variant/10 last:border-b-0 text-sm text-on-surface"
            >
              <span class="flex flex-col min-w-0">
                <span class="truncate font-semibold">{{ item.player }}</span>
                <span class="truncate text-[11px] text-on-surface-variant">
                  {{ item.club }} • {{ formatGameDate(item.dueDate) }}
                </span>
              </span>
              <strong class="font-data-mono whitespace-nowrap">
                {{ formatSignedMoney(item.amount) }}
              </strong>
            </li>
          </ul>
        </SectionPanel>
      </div>

      <div class="flex flex-col gap-5 min-w-0">
        <SectionPanel :title="t('finances.projection.title')" icon="calculate">
          <CategoryBars :lines="projection.lines" :total-label="t('finances.projection.total')" />
          <p v-if="projection.weeksLeft > 0" class="text-xs text-on-surface-variant">
            {{
              t(
                'finances.projection.seasonEnd',
                {
                  weeks: projection.weeksLeft,
                  value: formatMoney(projection.finalBalance),
                },
                projection.weeksLeft,
              )
            }}
          </p>
        </SectionPanel>
        <SectionPanel v-if="board" :title="t('finances.board.title')" icon="handshake">
          <div class="flex items-center justify-between gap-3">
            <span class="flex flex-col min-w-0">
              <strong class="text-sm text-on-surface">{{ translate(board.target) }}</strong>
              <span class="text-xs text-on-surface-variant">
                {{ t('finances.board.position', { position: board.position, total: board.total }) }}
              </span>
            </span>
            <span class="text-right text-xs text-on-surface-variant">
              <strong class="block font-data-mono text-xl text-on-surface">
                {{ Math.round(board.confidence) }}%
              </strong>
              {{ t(`finances.board.status.${board.status}`) }}
            </span>
          </div>
          <MeterBar :value="board.confidence" :max="100" :level="board.status" />
        </SectionPanel>
      </div>
    </div>
    <ExchangeNote />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Club, Competition, TransferObligation } from '@eleven/shared-types'
import {
  getInstallmentTotalDue,
  isBroadcastDealActive,
  type BoardConfidenceReport,
} from '@eleven/simulation-engine'
import SectionPanel from '@/components/app/SectionPanel.vue'
import MeterBar from '@/components/app/MeterBar.vue'
import BalanceChart from './BalanceChart.vue'
import CategoryBars from './CategoryBars.vue'
import ExchangeNote from './ExchangeNote.vue'
import FinanceKpis from './FinanceKpis.vue'
import {
  balanceHistory,
  isSponsorActive,
  type FinanceProjection,
  type LedgerEntry,
} from '@/utils/finances'
import { formatGameDate, translate } from '@/utils/gameText'
import { formatMoney, formatSignedMoney } from '@/utils/money'

const NEXT_COMMITMENTS = 5

const props = defineProps<{
  club: Club
  league: Competition | undefined
  date: string
  entries: LedgerEntry[]
  projection: FinanceProjection
  board: (BoardConfidenceReport & { position: number; total: number }) | null
  obligations: TransferObligation[]
  debt: number
  overdue: number
  banned: boolean
  playerNames: Map<string, string>
  clubNames: Map<string, string>
}>()

defineEmits<{ openTab: [id: 'debts'] }>()

const { t } = useI18n()

const history = computed(() => balanceHistory(props.entries, props.club.finances.balance))
const alerts = computed(() => {
  const { club, league, date, projection } = props
  const noBroadcast =
    league?.rules.broadcast?.model === 'individual' && !isBroadcastDealActive(club, league, date)
  const noSponsors = !club.finances.sponsors.some((sponsor) => isSponsorActive(sponsor, date))
  // Without its deals the income is not the usual one, so what it covers says little
  const hasDeals = !noBroadcast && !noSponsors
  return [
    { id: 'noSponsors', on: noSponsors },
    { id: 'noBroadcast', on: noBroadcast },
    { id: 'ban', on: props.banned },
    { id: 'overdue', on: props.overdue > 0 },
    { id: 'negativeBalance', on: club.finances.balance < 0 },
    {
      id: 'negativeProjection',
      on: hasDeals && club.finances.balance >= 0 && projection.finalBalance < 0,
    },
    { id: 'wages', on: hasDeals && projection.weeklyWages > projection.wageLimit },
  ].flatMap((alert) => (alert.on ? [alert.id] : []))
})

const commitments = computed(() =>
  props.obligations
    .flatMap((obligation) => {
      const pays = obligation.debtorClubId === props.club.id
      const other = pays ? obligation.creditorClubId : obligation.debtorClubId
      return obligation.installments
        .filter((item) => item.status === 'scheduled')
        .map((item) => ({
          id: `${obligation.id}_${item.id}`,
          dueDate: item.dueDate,
          amount: getInstallmentTotalDue(item) * (pays ? -1 : 1),
          player: props.playerNames.get(obligation.playerId) ?? '—',
          club: props.clubNames.get(other) ?? '—',
        }))
    })
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .slice(0, NEXT_COMMITMENTS),
)
</script>
