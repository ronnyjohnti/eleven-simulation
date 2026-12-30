<template>
  <TransferNegotiationModal
    v-if="negotiated && ownClub"
    :key="`offer-${negotiated.id}`"
    :player="negotiated"
    :seller-club="clubOf(ownerIdOf(negotiated))"
    :buyer-club="ownClub"
    :agreed-offer="agreed"
    :action-busy="busy"
    :modal-error="error"
    :current-date="currentDate"
    :initial-type="initialType ?? 'permanent'"
    @close="close"
    @submit="send(negotiated, $event)"
    @sign="sign"
  />
  <TransferNegotiationModal
    v-if="counter && counterBuyer && ownClub"
    :key="`counter-${counter.offer.id}`"
    mode="counter"
    :player="counter.player"
    :seller-club="ownClub"
    :buyer-club="counterBuyer"
    :incoming-offer="counter.offer"
    :action-busy="busy"
    :modal-error="error"
    :current-date="currentDate"
    @close="close"
    @submit-counter="answer"
  />
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { Club, Player, TransferOffer } from '@eleven/shared-types'
import { ownerIdOf } from '@eleven/simulation-engine'
import TransferNegotiationModal from '@/components/transfer/TransferNegotiationModal.vue'
import { useSaveStore } from '@/stores/useSaveStore'
import { useTransferStore } from '@/stores/useTransferStore'
import { errorText } from '@/utils/gameText'
import {
  buildOffer,
  type ContractTerms,
  type CounterTerms,
  type OfferTerms,
} from '@/utils/transferTerms'

type Negotiation = { offer: TransferOffer; player: Player }

/** The offer for a player, or the answer to who wants one of the club, from any screen. */
const props = defineProps<{
  clubs: Club[]
  player?: Player | null
  counter?: Negotiation | null
  /** A purchase that the club accepted, to be agreed with the player. */
  talks?: Negotiation | null
  initialType?: 'permanent' | 'loan'
}>()
const emit = defineEmits<{ close: []; sent: []; answered: [] }>()

const saveStore = useSaveStore()
const transferStore = useTransferStore()
const busy = ref(false)
const error = ref('')
/** The offer that the club has just accepted: the dialog goes on with the player. */
const justAgreed = ref<TransferOffer | null>(null)

const currentDate = computed(() => saveStore.currentSave?.currentDate ?? new Date().toISOString())
const clubOf = (id: string | null | undefined) => props.clubs.find((club) => club.id === id) ?? null
const ownClub = computed(() => clubOf(saveStore.currentSave?.playerClubId))
const counterBuyer = computed(() => clubOf(props.counter?.offer.fromClubId))
const negotiated = computed(() => props.player ?? props.talks?.player ?? null)
const agreed = computed(() => justAgreed.value ?? props.talks?.offer ?? null)
watch(
  () => negotiated.value?.id,
  () => (justAgreed.value = null),
)

function close() {
  error.value = ''
  // What was agreed with the club waits in the list of offers
  if (justAgreed.value) emit('sent')
  else emit('close')
}

async function run(action: () => Promise<unknown>): Promise<boolean> {
  busy.value = true
  error.value = ''
  try {
    await action()
    return true
  } catch (cause) {
    error.value = errorText(cause, 'transfers.actionFailed')
    return false
  } finally {
    busy.value = false
  }
}

const send = (player: Player, terms: OfferTerms) =>
  run(async () => {
    const save = saveStore.currentSave
    if (!save) return
    const offer = await transferStore.sendOffer(buildOffer(player, save, terms))
    if (offer.clubAgreed && offer.status === 'pending') justAgreed.value = offer
    else emit('sent')
  })

async function sign(terms: ContractTerms) {
  const id = agreed.value?.id
  if (id && (await run(() => transferStore.signPlayer(id, terms)))) emit('sent')
}

async function answer(terms: CounterTerms) {
  if (await run(() => transferStore.counterOffer(terms.offerId, terms))) emit('answered')
}
</script>
