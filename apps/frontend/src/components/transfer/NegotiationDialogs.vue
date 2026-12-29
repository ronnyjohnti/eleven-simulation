<template>
  <TransferNegotiationModal
    v-if="player && ownClub"
    :key="`offer-${player.id}`"
    :player="player"
    :seller-club="clubOf(ownerIdOf(player))"
    :buyer-club="ownClub"
    :action-busy="busy"
    :modal-error="error"
    :current-date="currentDate"
    :initial-type="initialType ?? 'permanent'"
    @close="close"
    @submit="send(player, $event)"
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
import { computed, ref } from 'vue'
import type { Club, Player, TransferOffer } from '@eleven/shared-types'
import { ownerIdOf } from '@eleven/simulation-engine'
import TransferNegotiationModal from '@/components/transfer/TransferNegotiationModal.vue'
import { useSaveStore } from '@/stores/useSaveStore'
import { useTransferStore } from '@/stores/useTransferStore'
import { errorText } from '@/utils/gameText'
import { buildOffer, type CounterTerms, type OfferTerms } from '@/utils/transferTerms'

/** The offer for a player, or the answer to who wants one of the club, from any screen. */
const props = defineProps<{
  clubs: Club[]
  player?: Player | null
  counter?: { offer: TransferOffer; player: Player } | null
  initialType?: 'permanent' | 'loan'
}>()
const emit = defineEmits<{ close: []; sent: []; answered: [] }>()

const saveStore = useSaveStore()
const transferStore = useTransferStore()
const busy = ref(false)
const error = ref('')

const currentDate = computed(() => saveStore.currentSave?.currentDate ?? new Date().toISOString())
const clubOf = (id: string | null | undefined) => props.clubs.find((club) => club.id === id) ?? null
const ownClub = computed(() => clubOf(saveStore.currentSave?.playerClubId))
const counterBuyer = computed(() => clubOf(props.counter?.offer.fromClubId))

function close() {
  error.value = ''
  emit('close')
}

async function run(action: () => Promise<void>): Promise<boolean> {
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

async function send(player: Player, terms: OfferTerms) {
  const save = saveStore.currentSave
  if (!save) return
  if (await run(() => transferStore.sendOffer(buildOffer(player, save, terms)))) emit('sent')
}

async function answer(terms: CounterTerms) {
  if (await run(() => transferStore.counterOffer(terms.offerId, terms))) emit('answered')
}
</script>
