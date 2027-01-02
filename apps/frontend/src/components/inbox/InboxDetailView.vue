<template>
  <article
    class="flex flex-col gap-5 bg-surface-container-low rounded-2xl p-5 lg:p-7 border border-outline-variant/15 shadow-sm"
  >
    <header class="flex items-start gap-4 pb-5 border-b border-outline-variant/15">
      <span
        class="grid place-items-center w-12 h-12 rounded-xl shrink-0"
        :class="TONE_CLASSES[look.tone]"
      >
        <span class="material-symbols-outlined text-[26px]">{{ look.icon }}</span>
      </span>
      <div class="flex flex-col gap-1.5 min-w-0 flex-1">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span
            class="px-2.5 py-0.5 rounded-full text-xs font-bold"
            :class="TONE_CLASSES[look.tone]"
          >
            {{ t(`inbox.categories.${message.category}`) }}
          </span>
          <time class="flex items-center gap-1 text-xs text-on-surface-variant">
            <span class="material-symbols-outlined text-[16px]">schedule</span>
            {{ formatGameDate(message.date) }}
          </time>
        </div>
        <h2 class="font-headline-lg text-xl lg:text-2xl text-on-surface leading-tight">
          {{ messageTitle(message) }}
        </h2>
        <p class="text-sm text-on-surface-variant">
          <InboxRichText :parts="messageParts(message, 'subtitle', find)" />
        </p>
      </div>
    </header>

    <InboxTransferProposalCard
      v-if="isProposal"
      :message="message"
      :player="resolvedPlayer"
      :proposing-club="proposingClub"
      :transfer-offer="transferOffer"
      :season-label="seasonLabel"
      :current-date="currentDate"
      @accept="$emit('accept-proposal', message)"
      @reject="$emit('reject-proposal', message)"
      @negotiate="$emit('negotiate-proposal', message)"
      @defer="$emit('defer-proposal', message)"
    />
    <template v-else>
      <blockquote
        v-if="kind === 'press' && body.length"
        class="pl-4 border-l-4 border-secondary text-base text-on-surface leading-relaxed"
      >
        <InboxRichText :parts="body" />
      </blockquote>
      <p v-else-if="body.length" class="text-sm text-on-surface leading-relaxed">
        <InboxRichText :parts="body" />
      </p>

      <InboxMatchReportCard v-if="kind === 'match'" :message="message" :clubs-map="clubsMap" />
      <InboxCupDrawCard
        v-else-if="kind === 'cupDraw'"
        :message="message"
        :clubs-map="clubsMap"
      />
      <InboxLoanReportCard
        v-else-if="message.loanReport"
        :report="message.loanReport"
        :clubs-map="clubsMap"
        :subjects="subjects"
      />
      <InboxAwardsCard v-else-if="kind === 'awards'" :message="message" :find="find" />
      <InboxSeasonCard
        v-else-if="kind === 'seasonEnd' || kind === 'cupChampion'"
        :message="message"
        :clubs-map="clubsMap"
        :find="find"
      />
      <template v-else>
        <InboxMove v-if="move" :from-id="move.from" :to-id="move.to" :clubs-map="clubsMap" />
        <InboxFacts :facts="factsOf(message)" :tone="look.tone" />
        <InboxClubStatus v-if="statusOf && ownClub" :about="statusOf" :club="ownClub" />
        <InboxSubjects :subjects="subjects" :clubs-map="clubsMap" />
      </template>
      <InboxOptions :message="message" @select="$emit('select-option', $event)" />
      <InboxActions :actions="actionsOf(message, find)" @close="$emit('close')" />
    </template>
  </article>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Club, InboxMessage, InboxOption, Player, TransferOffer } from '@eleven/shared-types'
import { useActiveDb } from '@/composables/useActiveDb'
import clubsRepo from '@/db/repositories/clubsRepo'
import playersRepo from '@/db/repositories/playersRepo'
import {
  formatGameDate,
  isOfferMessage,
  messageParts,
  messageTitle,
  offerIdFromMessage,
  withOriginalTerms,
  type EntityFinder,
} from '@/utils/gameText'
import {
  TONE_CLASSES,
  actionsOf,
  entitiesOf,
  factsOf,
  kindOf,
  lookOf,
  subjectsOf,
} from '@/utils/inboxMessages'
import InboxActions from './InboxActions.vue'
import InboxAwardsCard from './InboxAwardsCard.vue'
import InboxClubStatus from './InboxClubStatus.vue'
import InboxCupDrawCard from './InboxCupDrawCard.vue'
import InboxFacts from './InboxFacts.vue'
import InboxLoanReportCard from './InboxLoanReportCard.vue'
import InboxMatchReportCard from './InboxMatchReportCard.vue'
import InboxMove from './InboxMove.vue'
import InboxOptions from './InboxOptions.vue'
import InboxRichText from './InboxRichText.vue'
import InboxSeasonCard from './InboxSeasonCard.vue'
import InboxSubjects from './InboxSubjects.vue'
import InboxTransferProposalCard from './InboxTransferProposalCard.vue'

const props = defineProps<{
  message: InboxMessage
  clubsMap: Record<string, Club>
  find: EntityFinder
  seasonLabel: string
  currentDate?: string | undefined
}>()

defineEmits<{
  'select-option': [option: InboxOption]
  'accept-proposal': [message: InboxMessage]
  'reject-proposal': [message: InboxMessage]
  'negotiate-proposal': [message: InboxMessage]
  'defer-proposal': [message: InboxMessage]
  close: []
}>()

const { t } = useI18n()

const kind = computed(() => kindOf(props.message))
const look = computed(() => lookOf(props.message))
const body = computed(() => messageParts(props.message, 'body', props.find))
const ownClub = computed(() => props.clubsMap[props.message.clubId])
const isProposal = computed(
  () =>
    props.message.category === 'transfer' &&
    isOfferMessage(props.message) &&
    kind.value !== 'offerExpired' &&
    kind.value !== 'offerWindowClosed',
)

/** From one club to another, in the messages about a sale. */
const move = computed(() => {
  const from = entitiesOf(props.message, 'from', props.find)[0]
  const to = entitiesOf(props.message, 'to', props.find)[0]
  return from && to ? { from: from.id, to: to.id } : null
})
const statusOf = computed(() => {
  if (['inDebt', 'lateWages'].includes(kind.value)) return 'money'
  return ['boardWarning', 'boardUltimatum', 'goalReached', 'goalMissed'].includes(kind.value)
    ? 'board'
    : null
})
const subjects = computed(() => {
  // The clubs of a sale already are in its picture; the other deals of the week stay in the text
  const main = move.value ? entitiesOf(props.message, 'player', props.find) : null
  return main ?? subjectsOf(props.message, props.find)
})

const resolvedPlayer = ref<Player | null>(null)
const proposingClub = ref<Club | null>(null)
const transferOffer = ref<TransferOffer | null>(null)

async function resolveProposalDetails(): Promise<void> {
  if (transferOffer.value?.id !== offerIdFromMessage(props.message)) {
    resolvedPlayer.value = null
    proposingClub.value = null
    transferOffer.value = null
  }
  if (!isProposal.value) return

  const message = props.message
  try {
    const { activeDb } = useActiveDb()
    const offer = await activeDb.value?.transfer_offers.get(offerIdFromMessage(message))
    if (!offer) return
    const [player, club] = await Promise.all([
      playersRepo.getById(offer.playerId),
      props.clubsMap[offer.fromClubId] ?? clubsRepo.getById(offer.fromClubId),
    ])
    // Another message may have been opened meanwhile
    if (message.id !== props.message.id) return
    transferOffer.value = withOriginalTerms(offer, message)
    resolvedPlayer.value = player ?? null
    proposingClub.value = club ?? null
  } catch (cause) {
    console.warn('Error reading the transfer offer of a message:', cause)
  }
}

// The same message is read again after an answer, which changes the offer
watch(() => props.message, resolveProposalDetails, { immediate: true })
</script>
