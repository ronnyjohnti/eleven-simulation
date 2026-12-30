<template>
  <p v-if="!transferOffer || !player" class="py-6 text-center text-xs text-on-surface-variant">
    {{ messageBody(message) || t('inbox.proposalStatus.unavailable') }}
  </p>
  <div v-else class="flex flex-col gap-4 my-2 relative z-10">
    <div
      class="bg-surface-container rounded-2xl p-5 border border-outline-variant/15 flex flex-col gap-4 shadow-sm"
    >
      <div class="flex flex-wrap items-center justify-between gap-3">
        <RouterLink
          v-if="proposingClub"
          :to="{ name: 'club', params: { id: proposingClub.id } }"
          class="flex items-center gap-3 min-w-0 text-on-surface hover:text-primary"
        >
          <ClubCrest :club="proposingClub" :club-id="proposingClub.id" :size="44" />
          <strong class="text-base truncate">{{ proposingClub.name }}</strong>
        </RouterLink>
        <span
          v-if="status === 'pending' && patienceDays !== null"
          class="px-2.5 py-0.5 rounded-full text-[11px] font-data-mono font-bold flex items-center gap-1 border"
          :class="
            patienceDays <= 2
              ? 'bg-error/20 text-error border-error/30'
              : 'bg-tertiary-container/15 text-tertiary-container border-tertiary-container/30'
          "
        >
          <span class="material-symbols-outlined text-[14px]">schedule</span>
          {{ t('inbox.proposalOverview.patienceRemaining', { days: patienceDays }) }}
        </span>
      </div>
      <p class="text-sm text-on-surface leading-relaxed">{{ narrative }}</p>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
      <InboxProposalPlayerCard :player="player" :season-label="seasonLabel" />
      <InboxProposalTerms
        :offer="transferOffer"
        :currency="currency"
        :title="t('inbox.financialBreakdown.title')"
        icon="request_quote"
        original
      >
        <p v-if="status === 'pending' && !wasNegotiated" class="text-xs text-on-surface-variant">
          <strong class="text-on-surface">{{ t('inbox.staffAdvice.title') }}</strong>
          {{ t(`inbox.staffAdvice.${advice}`) }}
        </p>
      </InboxProposalTerms>
    </div>

    <InboxProposalTerms
      v-if="wasNegotiated"
      :offer="transferOffer"
      :currency="currency"
      :title="t('inbox.financialBreakdown.negotiatedTitle')"
      icon="handshake"
    />

    <p
      v-if="feedback"
      class="p-3 rounded-xl bg-primary/10 border border-primary/30 text-xs text-primary"
      role="status"
    >
      {{ feedback }}
    </p>

    <p v-if="paysClause" class="p-3 rounded-xl bg-error/10 text-xs text-error">
      {{ t('errors.releaseClausePaid') }}
    </p>
    <InboxProposalStatus
      v-if="status !== 'pending'"
      :status="status"
      :description="status === 'rejected' ? offerResponse(transferOffer) : ''"
    />
    <div
      v-else
      class="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-outline-variant/15"
    >
      <div class="flex flex-wrap items-center gap-2">
        <BaseButton variant="ghost" @click="askBoard">
          {{ t('inbox.actions.askBoard') }}
        </BaseButton>
        <BaseButton variant="ghost" @click="deferDecision">
          {{ t('inbox.actions.postponeDecision') }}
        </BaseButton>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <template v-if="!paysClause">
          <BaseButton variant="ghost" @click="$emit('reject')">
            {{ t('inbox.actions.rejectOffer') }}
          </BaseButton>
          <BaseButton variant="ghost" @click="$emit('negotiate')">
            {{ t('inbox.actions.negotiate') }}
          </BaseButton>
        </template>
        <BaseButton @click="$emit('accept')">
          {{
            isLoan
              ? t('inbox.actions.acceptLoan')
              : t('inbox.actions.acceptOffer', { amount: formatOriginalMoney(transferOffer.fee, currency) })
          }}
        </BaseButton>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { Club, InboxMessage, Player, TransferOffer } from '@eleven/shared-types'
import { negotiationCurrency, paysReleaseClause } from '@eleven/simulation-engine'
import { useSaveStore } from '@/stores/useSaveStore'
import BaseButton from '@/components/base/BaseButton.vue'
import ClubCrest from '@/components/app/ClubCrest.vue'
import InboxProposalPlayerCard from './InboxProposalPlayerCard.vue'
import InboxProposalStatus from './InboxProposalStatus.vue'
import InboxProposalTerms from './InboxProposalTerms.vue'
import { messageBody, offerResponse } from '@/utils/gameText'
import { primaryPosition } from '@/utils/playerPositions'
import { formatOriginalMoney } from '@/utils/money'

const DAY_MS = 24 * 3600 * 1000

const props = defineProps<{
  message: InboxMessage
  player: Player | null
  proposingClub?: Club | null
  transferOffer?: TransferOffer | null
  seasonLabel: string
  currentDate?: string | undefined
}>()

const emit = defineEmits<{ accept: []; reject: []; negotiate: []; defer: [] }>()

const { t } = useI18n()
const feedback = ref('')
const saveStore = useSaveStore()
const currency = computed(() => negotiationCurrency(saveStore.playerClub, props.proposingClub))

/** The offer knows better than the message: it can also be answered in the transfers screen. */
const status = computed(() => props.transferOffer?.status ?? 'pending')
const isLoan = computed(() => props.transferOffer?.type === 'loan')
/** The club cannot refuse who pays the release clause. */
const paysClause = computed(
  () =>
    status.value === 'pending' &&
    Boolean(
      props.player && props.transferOffer && paysReleaseClause(props.transferOffer, props.player),
    ),
)
const wasNegotiated = computed(() => props.transferOffer?.originalTerms !== undefined)

const patienceDays = computed(() => {
  const deadline = props.transferOffer?.responseDeadline
  if (!deadline || !props.currentDate) return props.transferOffer?.patienceDays ?? null
  return Math.max(0, Math.ceil((Date.parse(deadline) - Date.parse(props.currentDate)) / DAY_MS))
})

const narrative = computed(() => {
  const { player, transferOffer: offer } = props
  if (!player || !offer) return ''
  const params = {
    club: props.proposingClub?.name ?? '',
    player: player.name,
    age: player.age,
    position: primaryPosition(player),
    fee: formatOriginalMoney(offer.originalTerms?.fee ?? offer.fee, currency.value),
  }
  return t(isLoan.value ? 'inbox.proposalOverview.loan' : 'inbox.proposalOverview.sale', params)
})

const advice = computed(() => {
  if (isLoan.value) return 'loan'
  const { player, transferOffer: offer } = props
  return offer && player && offer.fee >= player.value ? 'sell' : 'askMore'
})

function askBoard(): void {
  feedback.value = t(`inbox.staffAdvice.board.${advice.value}`)
}

function deferDecision(): void {
  emit('defer')
  feedback.value = t('inbox.actions.decisionDeferred')
}

watch(
  () => props.message.id,
  () => (feedback.value = ''),
)
</script>
