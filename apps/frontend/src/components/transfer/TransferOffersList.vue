<template>
  <div class="bg-surface-container-low border border-outline-variant rounded-lg overflow-hidden flex flex-col">
    <!-- Header -->
    <div class="p-3 bg-surface-container flex items-center justify-between border-b border-outline-variant">
      <div class="flex items-center gap-2">
        <span class="material-symbols-outlined text-[20px]" :class="isIncoming ? 'text-secondary' : 'text-primary'">
          {{ isIncoming ? 'inbox' : 'send' }}
        </span>
        <span class="text-label-md font-label-md uppercase tracking-wider text-on-surface font-semibold">
          {{ isIncoming ? t('transfers.tabs.incoming') : t('transfers.tabs.outgoing') }}
        </span>
        <span class="text-label-xs font-label-xs text-outline">
          ({{ offers.length }})
        </span>
      </div>
    </div>

    <!-- Offers List -->
    <div v-if="offers.length > 0" class="divide-y divide-outline-variant/30">
      <article
        v-for="o in offers"
        :key="o.id"
        class="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-surface-container transition-colors"
      >
        <!-- Info stack -->
        <div class="flex flex-col gap-1">
          <div class="flex items-center gap-2 flex-wrap">
            <h3
              class="font-headline-sm text-body-md font-bold text-on-surface hover:text-primary cursor-pointer transition-colors"
              @click="emit('viewPlayer', o.playerId)"
            >
              {{ getPlayerName(o.playerId) }}
            </h3>
            <span class="px-2 py-0.5 rounded text-[10px] font-bold bg-surface-container-high border border-outline-variant text-on-surface-variant uppercase">
              {{ t(`transfers.types.${o.preContract ? 'preContract' : o.type === 'loan' ? 'loan' : 'buy'}`) }}
            </span>
            <span
              v-if="paysClause(o)"
              class="px-2 py-0.5 rounded text-[11px] font-bold bg-error/15 text-error"
              :title="t('errors.releaseClausePaid')"
            >
              {{ t('transfers.releaseClausePaid') }}
            </span>
          </div>

          <div class="flex items-center gap-3 text-body-sm font-data-mono flex-wrap">
            <template v-if="o.type === 'loan' && o.loan">
              <span v-for="row in loanTermRows(o.loan, getCurrency(o))" :key="row.icon" class="text-on-surface-variant">
                {{ row.label }}: <strong class="text-on-surface">{{ row.value }}</strong>
              </span>
            </template>
            <template v-else>
              <span v-if="o.fee > 0" class="text-primary font-bold">{{ formatOriginalMoney(o.fee, getCurrency(o)) }}</span>
              <!-- The wage is only known after the talks with the player -->
              <template v-if="!o.awaitsPlayer || o.status === 'accepted'">
                <span v-if="o.fee > 0" class="text-outline">•</span>
                <span class="text-on-surface-variant">{{ formatMonthlyWage(o.salary, currencyOfClub(o.fromClubId)) }}</span>
              </template>
              <template v-if="o.contractUntil">
                <span class="text-outline">•</span>
                <span class="text-on-surface-variant">{{ t('transfers.playerTerms.untilDate', { date: formatMonthYear(o.contractUntil, locale) }) }}</span>
              </template>
            </template>
            <span class="text-outline text-xs">
              • {{ isIncoming ? getClubName(o.fromClubId) : getClubName(o.toClubId) }}
            </span>
          </div>

          <div v-if="offerResponse(o)" class="text-xs text-outline italic mt-0.5">
            "{{ offerResponse(o) }}"
          </div>

          <!-- Patience or Waiting Indicator -->
          <div v-if="(isIncoming || o.clubAgreed) && o.status === 'pending' && (o.patienceDays || o.responseDeadline)" class="flex items-center gap-1 text-[11px] font-data-mono text-tertiary-container font-semibold mt-0.5">
            <span class="material-symbols-outlined text-[14px]">schedule</span>
            <span>{{ t('transfers.expiresInDays', { days: remainingDays(o) }, remainingDays(o)) }}</span>
          </div>

          <div v-else-if="o.responseScheduledDate && (o.status === 'countered' || (!isIncoming && o.status === 'pending'))" class="flex items-center gap-1 text-[11px] font-data-mono text-secondary font-semibold mt-0.5">
            <span class="material-symbols-outlined text-[14px]">hourglass_top</span>
            <span>{{ t('transfers.awaitingResponse') }}</span>
          </div>
        </div>

        <!-- Status & Actions -->
        <div class="flex items-center gap-3 justify-between md:justify-end shrink-0">
          <span
            class="px-2.5 py-1 rounded text-label-xs font-bold uppercase tracking-wider border"
            :class="statusBadgeClass(o.clubAgreed && o.status === 'pending' ? 'accepted' : o.status)"
          >
            {{ t(`transfers.status.${o.clubAgreed && o.status === 'pending' ? 'clubAgreed' : o.status}`) }}
          </span>

          <!-- The club accepted, and the player is waiting -->
          <div v-if="!isIncoming && o.clubAgreed && o.status === 'pending'" class="flex items-center gap-2">
            <RowButton icon="handshake" tone="primary" @click="emit('talk', o)">
              {{ t('transfers.talkToPlayer') }}
            </RowButton>
            <RowButton icon="close" tone="danger" @click="emit('reject', o.id)">
              {{ t('transfers.giveUp') }}
            </RowButton>
          </div>
          <!-- Incoming pending / countered actions -->
          <div
            v-if="(isIncoming && o.status === 'pending') || (o.status === 'countered' && !o.responseScheduledDate)"
            class="flex items-center gap-2"
          >
            <button
              type="button"
              class="px-3 py-1 rounded bg-primary-container hover:bg-primary text-on-primary font-bold text-label-xs uppercase tracking-wider transition-all shadow-sm"
              @click="emit('accept', o.id)"
            >
              {{ t('transfers.accept') }}
            </button>
            <button
              v-if="isIncoming && o.status === 'pending' && !paysClause(o)"
              type="button"
              class="px-3 py-1 rounded bg-surface-container-high hover:bg-surface-container border border-outline-variant text-on-surface font-bold text-label-xs uppercase tracking-wider transition-colors"
              @click="emit('counter', o)"
            >
              {{ t('transfers.counter') }}
            </button>
            <button
              v-if="!paysClause(o)"
              type="button"
              class="px-3 py-1 rounded bg-surface-container hover:bg-error-container text-on-surface-variant hover:text-error border border-outline-variant hover:border-error font-bold text-label-xs uppercase tracking-wider transition-colors"
              @click="emit('reject', o.id)"
            >
              {{ t('transfers.reject') }}
            </button>
          </div>
        </div>
      </article>
    </div>

    <!-- Empty State -->
    <div v-else class="p-8 text-center text-outline text-body-sm flex flex-col items-center gap-2">
      <span class="material-symbols-outlined text-3xl">inbox</span>
      <p>{{ t('common.empty') }}</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { CurrencyCode, Player, TransferOffer } from '@eleven/shared-types'
import { paysReleaseClause } from '@eleven/simulation-engine'
import RowButton from '@/components/app/RowButton.vue'
import { formatMonthYear } from '@/utils/formatters'
import { formatMonthlyWage, offerResponse } from '@/utils/gameText'
import { loanTermRows } from '@/utils/transferTerms'
import { currencyOfClub, formatOriginalMoney } from '@/utils/money'

const props = defineProps<{
  currentDate: string
  /** The players of the offers, or some of them. */
  players: Player[]
  offers: TransferOffer[]
  isIncoming: boolean
  getPlayerName: (id: string) => string
  getClubName: (id: string) => string
  getCurrency: (offer: TransferOffer) => CurrencyCode
}>()

const emit = defineEmits<{
  (e: 'accept', offerId: string): void
  (e: 'reject', offerId: string): void
  (e: 'counter', offer: TransferOffer): void
  (e: 'talk', offer: TransferOffer): void
  (e: 'viewPlayer', playerId: string): void
}>()

const { t, locale } = useI18n()

const playersById = computed(() => new Map(props.players.map((player) => [player.id, player])))
/** The club cannot refuse who pays the release clause. */
function paysClause(offer: TransferOffer): boolean {
  const player = playersById.value.get(offer.playerId)
  return Boolean(
    props.isIncoming && offer.status === 'pending' && player && paysReleaseClause(offer, player),
  )
}

function remainingDays(offer: TransferOffer): number {
  if (offer.responseDeadline) {
    const diff = new Date(offer.responseDeadline).getTime() - new Date(props.currentDate).getTime()
    return Math.max(0, Math.ceil(diff / (24 * 3600 * 1000)))
  }
  return offer.patienceDays ?? 7
}

function statusBadgeClass(status: string): string {
  switch (status) {
    case 'accepted':
      return 'bg-primary/20 text-primary border-primary/40'
    case 'countered':
      return 'bg-secondary/20 text-secondary border-secondary/40'
    case 'rejected':
      return 'bg-error-container/20 text-error border-error/40'
    case 'pending':
    default:
      return 'bg-tertiary-container/20 text-tertiary-container border-tertiary-container/40'
  }
}
</script>
