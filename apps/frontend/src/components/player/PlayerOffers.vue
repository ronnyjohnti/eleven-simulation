<template>
  <div v-if="offers.length > 0 || isOwn" class="flex flex-col gap-3">
    <p v-if="error" class="text-body-sm text-error" role="alert">{{ error }}</p>
    <TransferOffersList
      v-if="offers.length > 0"
      :offers="offers"
      :players="[player]"
      :is-incoming="isOwn"
      :current-date="currentDate"
      :get-player-name="() => player.name"
      :get-club-name="clubName"
      :get-currency="(offer) => currencyOfDeal(offer.toClubId, offer.fromClubId)"
      @accept="run(() => accept($event))"
      @reject="run(() => transferStore.rejectOffer($event))"
      @counter="countering = $event"
      @talk="talking = $event"
    />
    <SectionPanel v-else :title="t('transfers.tabs.incoming')" icon="inbox">
      <p class="text-xs text-on-surface-variant">{{ t('player.offers.empty') }}</p>
    </SectionPanel>
  </div>
  <NegotiationDialogs
    :clubs="clubs"
    :player="proposal ? player : null"
    :talks="talking ? { offer: talking, player } : null"
    :counter="countering ? { offer: countering, player } : null"
    :initial-type="proposal ?? 'permanent'"
    @close="closeDialogs"
    @sent="finish"
    @answered="finish"
  />
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Club, Player, TransferOffer } from '@eleven/shared-types'
import { ownerIdOf } from '@eleven/simulation-engine'
import SectionPanel from '@/components/app/SectionPanel.vue'
import NegotiationDialogs from '@/components/transfer/NegotiationDialogs.vue'
import TransferOffersList from '@/components/transfer/TransferOffersList.vue'
import { useSaveStore } from '@/stores/useSaveStore'
import { useTransferStore } from '@/stores/useTransferStore'
import { errorText } from '@/utils/gameText'
import { currencyOfDeal } from '@/utils/money'

/** The offers that a player of the club received, or the ones the club made for another one. */
const props = defineProps<{
  player: Player
  clubs: Club[]
  clubName: (id: string) => string
}>()
const emit = defineEmits<{ changed: [] }>()
/** The kind of offer being written, while it is. */
const proposal = defineModel<'permanent' | 'loan' | null>('proposal', { required: true })

const { t } = useI18n()
const saveStore = useSaveStore()
const transferStore = useTransferStore()
const countering = ref<TransferOffer | null>(null)
const talking = ref<TransferOffer | null>(null)
const error = ref('')

const ownId = computed(() => saveStore.currentSave?.playerClubId ?? '')
const currentDate = computed(() => saveStore.currentSave?.currentDate ?? '')
const isOwn = computed(() => ownerIdOf(props.player) === ownId.value)
const offers = computed(() =>
  transferStore.offers
    .filter(
      (offer) =>
        offer.playerId === props.player.id &&
        (isOwn.value ? offer.toClubId : offer.fromClubId) === ownId.value,
    )
    .sort((a, b) => b.date.localeCompare(a.date)),
)

function closeDialogs() {
  proposal.value = null
  countering.value = null
  talking.value = null
}
function finish() {
  closeDialogs()
  emit('changed')
}

/** What the club accepted goes on at once with the player. */
async function accept(id: string) {
  const offer = await transferStore.acceptOffer(id)
  if (offer.clubAgreed && offer.status === 'pending') talking.value = offer
}

async function run(action: () => Promise<void>) {
  error.value = ''
  try {
    await action()
    emit('changed')
  } catch (cause) {
    error.value = errorText(cause, 'transfers.actionFailed')
  }
}
</script>
