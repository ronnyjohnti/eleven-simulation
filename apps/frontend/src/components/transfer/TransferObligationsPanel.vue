<template>
  <section class="obligations-panel flex flex-col gap-4">
    <div v-if="transferBan.active" class="ban-banner" role="alert">
      <strong>{{ t('finances.transferBanActive') }}:</strong>
      <span>{{ t('transfers.banActive') }}</span>
    </div>

    <!-- 3 Executive Financial Overview Cards from Prototype 2 -->
    <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
      <div class="bg-surface-container-low p-4 rounded-lg border border-outline-variant flex flex-col justify-between">
        <span class="text-label-xs font-label-xs uppercase font-semibold text-outline">
          {{ t('transfers.totalToPay') }}
        </span>
        <div class="text-headline-md font-data-mono font-bold text-error tracking-tight mt-1">
          - {{ formatCurrency(payableTotal) }}
        </div>
        <div class="text-[11px] text-outline mt-1">
          {{ t('transfers.obligationsBuyerDesc') }}
        </div>
      </div>

      <div class="bg-surface-container-low p-4 rounded-lg border border-outline-variant flex flex-col justify-between">
        <span class="text-label-xs font-label-xs uppercase font-semibold text-outline">
          {{ t('transfers.totalToReceive') }}
        </span>
        <div class="text-headline-md font-data-mono font-bold text-primary tracking-tight mt-1">
          + {{ formatCurrency(receivableTotal) }}
        </div>
        <div class="text-[11px] text-outline mt-1">
          {{ t('transfers.obligationsSellerDesc') }}
        </div>
      </div>

      <div class="bg-surface-container-low p-4 rounded-lg border border-outline-variant flex flex-col justify-between">
        <span class="text-label-xs font-label-xs uppercase font-semibold text-outline">
          {{ t('transfers.projectedNet') }}
        </span>
        <div
          class="text-headline-md font-data-mono font-bold tracking-tight mt-1"
          :class="netFlow >= 0 ? 'text-secondary' : 'text-error'"
        >
          {{ netFlow >= 0 ? '+' : '' }}{{ formatCurrency(netFlow) }}
        </div>
        <div class="text-[11px] text-outline mt-1">
          {{ t('transfers.obligationsNetDesc') }}
        </div>
      </div>
    </div>

    <p v-if="actionError" class="feedback error" role="alert">{{ actionError }}</p>
    <p v-if="actionSuccess" class="feedback success" role="status">{{ actionSuccess }}</p>

    <p v-if="obligations.length === 0" class="muted">{{ t('common.empty') }}</p>

    <div v-else class="obligation-list">
      <article
        v-for="obl in obligations"
        :key="obl.id"
        class="obligation-card"
        :class="'obl-' + obl.status"
      >
        <header class="obl-head">
          <div class="obl-title">
            <strong>{{ playerName(obl.playerId) }}</strong>
            <span class="muted">
              {{ clubName(obl.debtorClubId) }} → {{ clubName(obl.creditorClubId) }}
            </span>
          </div>
          <BasePill>{{ t(`transfers.obligations.status.${obl.status}`) }}</BasePill>
        </header>

        <div class="obl-metrics">
          <span>
            {{ t('transfers.obligations.remaining') }}:
            <strong>{{ formatCurrency(remainingTotal(obl)) }}</strong>
          </span>
          <span v-if="overdueTotal(obl) > 0" class="text-danger">
            {{ t('transfers.obligations.overdue') }}:
            <strong>{{ formatCurrency(overdueTotal(obl)) }}</strong>
          </span>
          <span v-if="accruedInterest(obl) > 0">
            {{ t('transfers.obligations.interest') }}:
            <strong>{{ formatCurrency(accruedInterest(obl)) }}</strong>
          </span>
          <span>
            {{ t('transfers.obligations.renegotiationsUsed', { count: obl.renegotiationCount }) }}
          </span>
        </div>

        <div v-if="obl.patienceDeadline || deliveredNoticeCount(obl) > 0" class="obl-notices">
          <span v-if="deliveredNoticeCount(obl) > 0" class="notice-badge">
            {{ t('transfers.obligations.noticesDelivered', { count: deliveredNoticeCount(obl) }) }}
          </span>
          <span v-if="obl.patienceDeadline" class="muted">
            {{ t('transfers.obligations.patienceDeadline', { date: formatDate(obl.patienceDeadline) }) }}
          </span>
        </div>

        <div v-if="obl.legalCase" class="obl-case" :class="'case-' + obl.legalCase.status">
          <strong>
            {{
              obl.legalCase.jurisdiction === 'fifa'
                ? t('transfers.obligations.legalCase.fifa')
                : t('transfers.obligations.legalCase.national_federation', {
                    country: obl.legalCase.countryCode ?? '—',
                  })
            }}
          </strong>
          <span>
            <template v-if="obl.legalCase.status === 'filed'">
              {{ t('transfers.obligations.legalCase.filed', { date: formatDate(obl.legalCase.rulingDate) }) }}
            </template>
            <template v-else-if="obl.legalCase.ruling === 'adverse' && obl.legalCase.status === 'ruled'">
              {{ t('transfers.obligations.legalCase.adverse') }}
            </template>
            <template v-else>
              {{ t('transfers.obligations.legalCase.closed') }}
            </template>
          </span>
        </div>

        <div class="installment-list">
          <div v-for="inst in obl.installments" :key="inst.id" class="installment-row">
            <span class="inst-date">{{ formatDate(inst.dueDate) }}</span>
            <span class="inst-amount">
              {{ formatCurrency(installmentDue(inst)) }}
              <small v-if="inst.accruedInterest > 0" class="muted">
                (+{{ formatCurrency(inst.accruedInterest) }})
              </small>
            </span>
            <span class="inst-status">
              {{ t(`transfers.obligations.installmentStatus.${inst.status}`) }}
            </span>
            <BaseButton
              v-if="canPayInstallment(obl, inst)"
              variant="primary"
              radius="control"
              @click="handlePay(obl.id, inst.id)"
            >
              {{ t('transfers.obligations.payInstallment') }}
            </BaseButton>
          </div>
        </div>

        <footer v-if="canRenegotiate(obl)" class="obl-actions">
          <BaseButton variant="ghost" radius="control" @click="openRenegotiation(obl)">
            {{ t('transfers.obligations.renegotiate') }}
          </BaseButton>
        </footer>
      </article>
    </div>

    <div v-if="renegotiatingObligation" class="overlay" @click.self="renegotiatingObligation = null">
      <div class="modal">
        <header class="modal-head">
          <h2>{{ t('transfers.obligations.renegotiate') }}</h2>
          <button class="x" type="button" @click="renegotiatingObligation = null">×</button>
        </header>
        <div class="modal-body">
          <p class="muted">
            {{ playerName(renegotiatingObligation.playerId) }} •
            {{ t('transfers.obligations.remaining') }}:
            <strong>{{ formatCurrency(remainingTotal(renegotiatingObligation)) }}</strong>
          </p>
          <div class="schedule-editor">
            <div v-for="(item, idx) in renegotiationSchedule" :key="item.id" class="schedule-row">
              <input v-model.number="item.amount" type="number" min="1" />
              <input v-model="item.dueDate" type="date" />
              <BaseButton
                v-if="renegotiationSchedule.length > 1"
                variant="ghost"
                radius="control"
                @click="removeRenegotiationRow(idx)"
              >
                {{ t('transfers.schedule.removeInstallment') }}
              </BaseButton>
            </div>
            <BaseButton variant="ghost" radius="control" @click="addRenegotiationRow">
              {{ t('transfers.schedule.addInstallment') }}
            </BaseButton>
          </div>
        </div>
        <footer class="modal-foot">
          <BaseButton variant="ghost" radius="control" @click="renegotiatingObligation = null">
            {{ t('common.cancel') }}
          </BaseButton>
          <BaseButton variant="accent" radius="control" @click="submitRenegotiation">
            {{ t('common.confirm') }}
          </BaseButton>
        </footer>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type {
  TransferBanStatus,
  TransferInstallment,
  TransferObligation,
  TransferObligationInstallment,
} from '@eleven/shared-types'
import {
  addCareerDays,
  getInstallmentTotalDue,
  getObligationOverdueTotal,
  getObligationRemainingTotal,
  toCareerDateKey,
} from '@eleven/simulation-engine'
import BaseButton from '@/components/base/BaseButton.vue'
import BasePill from '@/components/base/BasePill.vue'

const props = defineProps<{
  obligations: TransferObligation[]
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
const renegotiatingObligation = ref<TransferObligation | null>(null)
const renegotiationSchedule = ref<TransferInstallment[]>([])

function playerName(id: string): string {
  return props.playerNames.get(id) ?? id
}

function clubName(id: string): string {
  return props.clubNames.get(id) ?? id
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 0,
  }).format(value)
}

function formatDate(date: string): string {
  return toCareerDateKey(date)
}

function installmentDue(inst: TransferObligationInstallment): number {
  return getInstallmentTotalDue(inst)
}

function remainingTotal(obl: TransferObligation): number {
  return getObligationRemainingTotal(obl)
}

const payableTotal = computed(() => {
  return props.obligations
    .filter((obl) => obl.debtorClubId === props.currentClubId)
    .reduce((sum, obl) => sum + remainingTotal(obl), 0)
})

const receivableTotal = computed(() => {
  return props.obligations
    .filter((obl) => obl.creditorClubId === props.currentClubId)
    .reduce((sum, obl) => sum + remainingTotal(obl), 0)
})

const netFlow = computed(() => receivableTotal.value - payableTotal.value)

function overdueTotal(obl: TransferObligation): number {
  return getObligationOverdueTotal(obl, props.currentDate)
}

function accruedInterest(obl: TransferObligation): number {
  return obl.installments.reduce((sum, inst) => sum + inst.accruedInterest, 0)
}

function deliveredNoticeCount(obl: TransferObligation): number {
  return obl.notices.filter((notice) => Boolean(notice.deliveredAt)).length
}

function canPayInstallment(obl: TransferObligation, inst: TransferObligationInstallment): boolean {
  return (
    props.careerMode !== 'coach' &&
    obl.debtorClubId === props.currentClubId &&
    inst.status === 'scheduled'
  )
}

function canRenegotiate(obl: TransferObligation): boolean {
  return (
    props.careerMode !== 'coach' &&
    obl.debtorClubId === props.currentClubId &&
    obl.status === 'overdue' &&
    obl.renegotiationCount < 2
  )
}

async function handlePay(obligationId: string, installmentId: string): Promise<void> {
  actionError.value = ''
  actionSuccess.value = ''
  try {
    await props.onPayInstallment(obligationId, installmentId)
    actionSuccess.value = t('transfers.obligations.paidSuccess')
  } catch (cause) {
    actionError.value = cause instanceof Error ? cause.message : t('transfers.actionFailed')
  }
}

function openRenegotiation(obl: TransferObligation): void {
  actionError.value = ''
  actionSuccess.value = ''
  renegotiatingObligation.value = obl
  const total = remainingTotal(obl)
  const baseKey = toCareerDateKey(props.currentDate)
  renegotiationSchedule.value = [
    {
      id: `reneg_${obl.id}_1`,
      amount: total,
      dueDate: addCareerDays(baseKey, 30),
    },
  ]
}

function addRenegotiationRow(): void {
  const last = renegotiationSchedule.value[renegotiationSchedule.value.length - 1]
  const nextDate = last ? addCareerDays(last.dueDate, 30) : addCareerDays(props.currentDate, 30)
  renegotiationSchedule.value.push({
    id: `reneg_row_${Date.now()}_${renegotiationSchedule.value.length + 1}`,
    amount: 0,
    dueDate: nextDate,
  })
}

function removeRenegotiationRow(index: number): void {
  renegotiationSchedule.value.splice(index, 1)
}

async function submitRenegotiation(): Promise<void> {
  if (!renegotiatingObligation.value) return
  actionError.value = ''
  actionSuccess.value = ''
  try {
    await props.onRenegotiate(renegotiatingObligation.value.id, renegotiationSchedule.value)
    renegotiatingObligation.value = null
    actionSuccess.value = t('transfers.obligations.renegotiateSuccess')
  } catch (cause) {
    actionError.value = cause instanceof Error ? cause.message : t('transfers.actionFailed')
  }
}
</script>

<style scoped>
.obligations-panel {
  display: grid;
  gap: var(--spacing-sm);
}
.ban-banner {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 12px 14px;
  border-radius: var(--radius-card);
  background: color-mix(in srgb, var(--color-danger) 14%, transparent);
  border: 1px solid color-mix(in srgb, var(--color-danger) 45%, transparent);
  color: var(--color-text);
  font-size: 13px;
}
.feedback {
  margin: 0;
  font-size: 13px;
  padding: 10px 12px;
  border-radius: var(--radius-control);
}
.feedback.error {
  color: var(--color-danger);
  background: color-mix(in srgb, var(--color-danger) 10%, transparent);
}
.feedback.success {
  color: var(--color-primary);
  background: color-mix(in srgb, var(--color-primary) 12%, transparent);
}
.obligation-list {
  display: grid;
  gap: var(--spacing-sm);
}
.obligation-card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  padding: var(--spacing-md);
  display: grid;
  gap: 10px;
}
.obligation-card.obl-overdue {
  border-color: color-mix(in srgb, var(--color-danger) 55%, var(--color-border));
}
.obl-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}
.obl-title {
  display: grid;
  gap: 2px;
}
.obl-metrics,
.obl-notices {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  font-size: 12px;
}
.notice-badge {
  padding: 2px 8px;
  border-radius: var(--radius-pill);
  background: color-mix(in srgb, var(--color-warning, #eab308) 18%, transparent);
  font-weight: 600;
}
.obl-case {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 10px;
  border-radius: var(--radius-control);
  background: var(--color-surface-muted);
  font-size: 12px;
}
.obl-case.case-ruled {
  background: color-mix(in srgb, var(--color-danger) 12%, transparent);
}
.installment-list {
  display: grid;
  gap: 6px;
}
.installment-row {
  display: grid;
  grid-template-columns: auto 1fr auto auto;
  align-items: center;
  gap: 12px;
  padding: 6px 0;
  border-top: 1px solid var(--color-border);
  font-size: 12px;
}
.inst-date {
  font-family: var(--font-mono);
}
.text-danger {
  color: var(--color-danger);
}
.muted {
  color: var(--color-text-secondary);
  font-size: 12px;
}
.obl-actions {
  display: flex;
  justify-content: flex-end;
}
.overlay {
  position: fixed;
  inset: 0;
  background: rgba(8, 12, 18, 0.55);
  display: grid;
  place-items: center;
  z-index: 40;
}
.modal {
  width: min(480px, 92vw);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  padding: var(--spacing-md);
  display: grid;
  gap: 14px;
}
.modal-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.modal-head h2 {
  margin: 0;
  font-size: 16px;
}
.x {
  background: transparent;
  border: none;
  color: var(--color-text);
  font-size: 20px;
  cursor: pointer;
}
.schedule-editor {
  display: grid;
  gap: 8px;
}
.schedule-row {
  display: grid;
  grid-template-columns: 1fr 1fr auto;
  gap: 8px;
  align-items: center;
}
.schedule-row input {
  padding: 6px 8px;
  border-radius: var(--radius-control);
  border: 1px solid var(--color-border);
  background: var(--color-bg);
  color: var(--color-text);
}
.modal-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
