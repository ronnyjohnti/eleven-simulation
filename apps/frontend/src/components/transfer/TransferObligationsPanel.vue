<template>
  <section class="flex flex-col gap-5">
    <p
      v-if="transferBan.active"
      role="alert"
      class="flex items-center gap-2.5 px-4 py-3 rounded-xl border border-error/40 bg-error/10 text-sm text-on-surface"
    >
      <span class="material-symbols-outlined text-[20px] text-error">gavel</span>
      <span>
        <strong>{{ t('finances.transferBanActive') }}:</strong> {{ t('transfers.banActive') }}
      </span>
    </p>

    <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
      <KpiTile
        :label="t('transfers.totalToPay')"
        icon="north_east"
        :value="formatCurrencyBRL(-payableTotal)"
        :hint="t('transfers.obligationsBuyerDesc')"
      />
      <KpiTile
        :label="t('transfers.totalToReceive')"
        icon="south_west"
        :value="formatSignedBRL(receivableTotal)"
        :hint="t('transfers.obligationsSellerDesc')"
      />
      <KpiTile
        :label="t('transfers.projectedNet')"
        icon="balance"
        :value="formatSignedBRL(receivableTotal - payableTotal)"
        :hint="t('transfers.obligationsNetDesc')"
      />
    </div>

    <TransferClausesPanel
      :clauses="clauses"
      :current-club-id="currentClubId"
      :player-names="playerNames"
      :club-names="clubNames"
    />

    <p v-if="actionError" class="text-sm text-error" role="alert">{{ actionError }}</p>
    <p v-if="actionSuccess" class="text-sm text-primary" role="status">{{ actionSuccess }}</p>
    <p
      v-if="obligations.length === 0"
      class="p-12 text-center text-sm text-on-surface-variant"
    >
      {{ t('common.empty') }}
    </p>

    <TransferObligationCard
      v-for="obligation in obligations"
      :key="obligation.id"
      :obligation="obligation"
      :player-name="nameOf(playerNames, obligation.playerId)"
      :debtor-name="nameOf(clubNames, obligation.debtorClubId)"
      :creditor-name="nameOf(clubNames, obligation.creditorClubId)"
      :current-date="currentDate"
      :can-manage="careerMode !== 'coach' && obligation.debtorClubId === currentClubId"
      @pay="pay(obligation.id, $event)"
      @renegotiate="startRenegotiation(obligation)"
    />

    <TransferRenegotiationModal
      v-if="renegotiating"
      :player-name="nameOf(playerNames, renegotiating.playerId)"
      :total="getObligationRemainingTotal(renegotiating)"
      :current-date="currentDate"
      :error="modalError"
      @close="renegotiating = null"
      @confirm="renegotiate"
    />
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type {
  TransferBanStatus,
  TransferInstallment,
  TransferObligation,
} from '@eleven/shared-types'
import { getObligationRemainingTotal, type ActiveClause } from '@eleven/simulation-engine'
import KpiTile from '@/components/app/KpiTile.vue'
import TransferClausesPanel from './TransferClausesPanel.vue'
import TransferObligationCard from './TransferObligationCard.vue'
import TransferRenegotiationModal from './TransferRenegotiationModal.vue'
import { formatCurrencyBRL, formatSignedBRL } from '@/utils/formatters'
import { errorText } from '@/utils/gameText'

const props = defineProps<{
  obligations: TransferObligation[]
  clauses: ActiveClause[]
  transferBan: TransferBanStatus
  currentClubId: string
  careerMode: 'manager' | 'coach' | 'director'
  currentDate: string
  playerNames: Map<string, string>
  clubNames: Map<string, string>
  onPayInstallment: (obligationId: string, installmentId: string) => Promise<void>
  onRenegotiate: (obligationId: string, schedule: TransferInstallment[]) => Promise<void>
}>()

const { t } = useI18n()
const actionError = ref('')
const actionSuccess = ref('')
const modalError = ref('')
const renegotiating = ref<TransferObligation | null>(null)

const nameOf = (names: Map<string, string>, id: string) => names.get(id) ?? id

const remainingOf = (side: 'debtorClubId' | 'creditorClubId') =>
  props.obligations
    .filter((obligation) => obligation[side] === props.currentClubId)
    .reduce((sum, obligation) => sum + getObligationRemainingTotal(obligation), 0)
const payableTotal = computed(() => remainingOf('debtorClubId'))
const receivableTotal = computed(() => remainingOf('creditorClubId'))

function clearFeedback() {
  actionError.value = ''
  actionSuccess.value = ''
  modalError.value = ''
}

async function pay(obligationId: string, installmentId: string) {
  clearFeedback()
  try {
    await props.onPayInstallment(obligationId, installmentId)
    actionSuccess.value = t('transfers.obligations.paidSuccess')
  } catch (cause) {
    actionError.value = errorText(cause, 'transfers.actionFailed')
  }
}

function startRenegotiation(obligation: TransferObligation) {
  clearFeedback()
  renegotiating.value = obligation
}

async function renegotiate(schedule: TransferInstallment[]) {
  if (!renegotiating.value) return
  clearFeedback()
  try {
    await props.onRenegotiate(renegotiating.value.id, schedule)
    renegotiating.value = null
    actionSuccess.value = t('transfers.obligations.renegotiateSuccess')
  } catch (cause) {
    modalError.value = errorText(cause, 'transfers.actionFailed')
  }
}
</script>
