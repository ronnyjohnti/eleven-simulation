<template>
  <div
    class="fixed inset-0 z-50 bg-surface-container-lowest/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
  >
    <div
      class="bg-surface border border-outline-variant rounded-xl w-full max-w-4xl shadow-2xl flex flex-col my-auto max-h-[92vh] overflow-hidden"
      role="dialog"
      aria-modal="true"
      :aria-label="player.name"
    >
      <NegotiationHeader
        :player="player"
        :club="sellerClub"
        :value="money(player.value)"
        @close="$emit('close')"
      />

      <div
        v-if="mode === 'counter' && incomingOffer"
        class="bg-surface-container-lowest px-4 sm:px-6 py-3 border-b border-outline-variant flex items-center justify-between gap-4 flex-wrap shrink-0"
      >
        <div class="flex items-center gap-2.5">
          <span class="material-symbols-outlined text-secondary text-[22px]">swap_horiz</span>
          <div class="flex flex-col">
            <span class="text-label-xs font-label-xs uppercase tracking-wider font-bold text-secondary">
              {{ t('transfers.counterModalTitle') }}
            </span>
            <span class="text-xs text-on-surface">
              {{
                t('transfers.counterModalOriginalOffer', {
                  value:
                    incomingOffer.type === 'loan'
                      ? t('transfers.types.loan')
                      : money(incomingOffer.fee),
                })
              }}
              •
              <strong class="text-on-surface-variant">{{ buyerClub.name }}</strong>
            </span>
          </div>
        </div>
        <span
          v-if="patienceDays !== null"
          class="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-data-mono font-bold"
          :class="
            patienceDays <= 2
              ? 'bg-error/20 text-error border border-error/40'
              : 'bg-tertiary-container/10 border border-tertiary-container/30 text-tertiary-container'
          "
        >
          <span class="material-symbols-outlined text-[16px]">schedule</span>
          {{ t('inbox.proposalOverview.patienceRemaining', { days: patienceDays }) }}
        </span>
      </div>
      <NegotiationSteps v-else-if="hasTwoStages" :stage="agreedOffer ? 2 : 1" />

      <div class="p-4 sm:p-6 overflow-y-auto flex flex-col gap-5 flex-1">
        <p
          v-if="modalError"
          role="alert"
          class="p-3 rounded bg-error-container/20 border border-error/50 text-error text-body-sm"
        >
          {{ modalError }}
        </p>
        <CounterOfferPanel
          v-if="mode === 'counter' && incomingOffer"
          :offer="incomingOffer"
          :player="player"
          :buyer="buyerClub"
          :currency="currency"
          :current-date="currentDate"
          :busy="actionBusy"
          @close="$emit('close')"
          @submit="$emit('submit-counter', $event)"
        />
        <PlayerTermsPanel
          v-else-if="agreedOffer"
          kind="transfer"
          :player="player"
          :buyer="buyerClub"
          :current-date="currentDate"
          :deadline="agreedOffer.responseDeadline"
          :busy="actionBusy"
          @close="$emit('close')"
          @submit="$emit('sign', $event)"
        />
        <template v-else>
          <div
            v-if="sellerClub"
            class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-outline-variant/60"
          >
            <span class="text-label-xs font-label-xs uppercase tracking-wider text-outline">
              {{ t('transfers.offerType') }}:
            </span>
            <div class="flex flex-wrap items-center gap-2">
              <button
                v-for="kind in kinds"
                :key="kind"
                type="button"
                class="px-3 py-1 rounded text-label-xs font-bold transition-all cursor-pointer"
                :class="
                  offerKind === kind
                    ? 'bg-primary text-on-primary shadow-sm'
                    : 'bg-surface-container text-on-surface-variant hover:text-on-surface'
                "
                :aria-pressed="offerKind === kind"
                @click="offerKind = kind"
              >
                {{ t(`transfers.types.${kind === 'loan' && isExtension ? 'extension' : kind}`) }}
              </button>
            </div>
          </div>
          <PlayerTermsPanel
            v-if="!sellerClub || offerKind === 'preContract'"
            :kind="sellerClub ? 'preContract' : 'free'"
            :player="player"
            :buyer="buyerClub"
            :current-club="sellerClub"
            :current-date="currentDate"
            :busy="actionBusy"
            @close="$emit('close')"
            @submit="submitContract"
          />
          <ClubOfferPanel
            v-else
            :type="offerKind"
            :player="player"
            :seller="sellerClub"
            :buyer="buyerClub"
            :currency="currency"
            :current-date="currentDate"
            :busy="actionBusy"
            @close="$emit('close')"
            @submit="$emit('submit', $event)"
          />
        </template>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Club, Player, TransferOffer } from '@eleven/shared-types'
import { canSignPreContract, isBorrowed, negotiationCurrency } from '@eleven/simulation-engine'
import { formatOriginalMoney } from '@/utils/money'
import type { ContractTerms, CounterTerms, OfferTerms } from '@/utils/transferTerms'
import ClubOfferPanel from './ClubOfferPanel.vue'
import CounterOfferPanel from './CounterOfferPanel.vue'
import NegotiationHeader from './NegotiationHeader.vue'
import NegotiationSteps from './NegotiationSteps.vue'
import PlayerTermsPanel from './PlayerTermsPanel.vue'

type OfferKind = 'permanent' | 'loan' | 'preContract'
const DAY_MS = 24 * 3600 * 1000

/** A purchase, in its stages with the club and with the player, or the answer to an offer. */
const props = withDefaults(
  defineProps<{
    mode?: 'outgoing' | 'counter'
    player: Player
    sellerClub?: Club | null
    buyerClub: Club
    incomingOffer?: TransferOffer | null
    /** The offer that the club accepted, when only the player is missing. */
    agreedOffer?: TransferOffer | null
    actionBusy: boolean
    modalError?: string
    currentDate: string
    initialType?: 'permanent' | 'loan'
  }>(),
  {
    mode: 'outgoing',
    sellerClub: null,
    incomingOffer: null,
    agreedOffer: null,
    modalError: '',
    initialType: 'permanent',
  },
)
const emit = defineEmits<{
  close: []
  submit: [terms: OfferTerms]
  sign: [terms: ContractTerms]
  'submit-counter': [terms: CounterTerms]
}>()

const { t } = useI18n()

/** Clubs of different currencies negotiate in euros; the wages are in the one of the buyer. */
const currency = computed(() => negotiationCurrency(props.buyerClub, props.sellerClub))
const money = (euros: number) => formatOriginalMoney(euros, currency.value)

const offerKind = ref<OfferKind>(props.initialType)
const kinds = computed<OfferKind[]>(() => [
  'permanent',
  'loan',
  ...(canSignPreContract(props.player, props.buyerClub.id, props.currentDate)
    ? (['preContract'] as const)
    : []),
])
/** The player is already here on loan, which may be longer. */
const isExtension = computed(
  () => isBorrowed(props.player) && props.player.clubId === props.buyerClub.id,
)
const hasTwoStages = computed(
  () => props.agreedOffer !== null || (props.sellerClub !== null && offerKind.value === 'permanent'),
)

const patienceDays = computed(() => {
  const { responseDeadline, patienceDays: days } = props.incomingOffer ?? {}
  if (!responseDeadline) return days ?? null
  const left = Date.parse(responseDeadline) - Date.parse(props.currentDate)
  return Math.max(0, Math.ceil(left / DAY_MS))
})

function submitContract(contract: ContractTerms) {
  emit('submit', {
    type: 'permanent',
    fee: 0,
    schedule: [],
    contract,
    ...(props.sellerClub ? { preContract: true } : {}),
  })
}
</script>
