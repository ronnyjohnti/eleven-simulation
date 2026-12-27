<template>
  <div class="flex flex-col bg-surface-container-low rounded-2xl p-6 lg:p-8 shadow-xl relative overflow-hidden border border-outline-variant/15">
    <!-- Ambient Brand Watermark Background -->
    <div class="absolute -right-16 -top-16 w-80 h-80 rounded-full bg-primary/5 blur-3xl pointer-events-none" />
    <div class="absolute right-6 top-6 opacity-5 pointer-events-none select-none">
      <ClubCrest :club-id="message.clubId" :size="50" />
    </div>

    <!-- Dispatch Header -->
    <div class="flex flex-col gap-3 pb-4 relative z-10 border-b border-outline-variant/15">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex items-center gap-2 flex-wrap">
          <span
            class="px-2.5 py-0.5 rounded-full font-label-xs text-xs uppercase tracking-wider font-bold"
            :class="categoryBadgeStyle(message.category)"
          >
            {{ categoryLabel(message.category) }}
          </span>
          <span
            v-if="isProposal && !proposalResolved"
            class="px-2.5 py-0.5 rounded-full bg-error-container text-on-error font-label-xs text-xs uppercase tracking-wider font-semibold"
          >
            {{ t('inbox.responseDeadline', { hours: 48 }) }}
          </span>
        </div>
        <div class="flex items-center gap-2 text-on-surface-variant">
          <span class="font-data-mono text-xs flex items-center gap-1">
            <span class="material-symbols-outlined text-[16px]">schedule</span>
            {{ formatCleanDate(message.date) }}
          </span>
          <ClubCrest :club-id="message.clubId" :size="50" />
        </div>
      </div>

      <h2 class="font-headline-lg text-2xl lg:text-3xl text-on-surface tracking-tight leading-tight">
        {{ messageTitle(message) }}
      </h2>

      <!-- Sender / Receiver Bar -->
      <div class="flex items-center justify-between flex-wrap gap-4 bg-surface-container-high/80 p-3.5 rounded-xl border border-outline-variant/15">
        <div class="flex items-center gap-3">
          <!-- Club Crest when proposal, else generic category icon -->
          <RouterLink
            v-if="isProposal && proposingClub"
            :to="{ name: 'club', params: { id: proposingClub.id } }"
            class="relative shrink-0 hover:ring-2 hover:ring-primary rounded-xl transition-all flex items-center justify-center"
            :title="proposingClub.name"
          >
            <ClubCrest :club="proposingClub" :club-id="proposingClub.id" :size="44" />
          </RouterLink>
          <div
            v-else
            class="w-11 h-11 rounded-xl bg-primary/10 flex items-center justify-center text-primary font-display-md text-headline-sm"
          >
            <span class="material-symbols-outlined text-[24px]">
              {{ categoryIcon(message.category) }}
            </span>
          </div>
          <div class="flex flex-col">
            <span class="font-label-md text-sm text-on-surface font-bold">
              {{ messageSubtitle(message) }}
            </span>
            <span class="font-label-xs text-xs text-on-surface-variant">
              {{ categoryLabel(message.category) }}
            </span>
          </div>
        </div>
        <div class="flex items-center gap-2 flex-wrap">
          <span class="px-2 py-1 rounded-md bg-surface-container-lowest text-outline font-data-mono text-xs">
            {{ t('inbox.dispatchId', { id: message.id.slice(0, 8).toUpperCase() }) }}
          </span>
          <span
            v-if="isProposal"
            class="px-2 py-1 rounded-md bg-primary/10 text-primary font-data-mono text-xs font-semibold"
          >
            {{ t('inbox.viaTms') }}
          </span>
        </div>
      </div>
    </div>

    <!-- Formal Letterhead Body (when not customized by special card) -->
    <div
      v-if="!isProposal && !isMatch && !isMedical && !isLocker && !isCupDraw"
      class="py-5 flex flex-col gap-3 relative z-10 font-body-md text-sm text-on-surface leading-relaxed"
    >
      <p v-if="messageBody(message)" class="whitespace-pre-line text-on-surface-variant">
        {{ messageBody(message) }}
      </p>

      <!-- Generic Dilemma / Press Conference Options -->
      <div
        v-if="message.options && message.options.length > 0"
        class="space-y-3 pt-4 border-t border-outline-variant/15"
      >
        <h4 class="font-label-xs text-xs uppercase tracking-wider text-secondary font-bold">
          {{ message.selectedOptionId ? t('dashboard.inboxDialog.responseRecorded') : t('dashboard.inboxDialog.chooseResponse') }}
        </h4>

        <div v-if="!message.selectedOptionId" class="space-y-2">
          <button
            v-for="opt in message.options"
            :key="opt.id"
            type="button"
            class="w-full text-left p-3.5 rounded-xl bg-surface-container hover:bg-surface-container-high border border-outline-variant/20 hover:border-primary/40 text-xs text-on-surface transition-all cursor-pointer flex items-center justify-between"
            @click="$emit('select-option', opt)"
          >
            <span>{{ optionLabel(opt) }}</span>
            <span class="material-symbols-outlined text-[16px] text-outline">chevron_right</span>
          </button>
        </div>
        <div
          v-else
          class="p-4 rounded-xl bg-primary/10 border border-primary/25 space-y-1.5"
        >
          <p class="font-headline-sm text-xs text-primary font-bold">
            {{ selectedOption ? optionLabel(selectedOption) : '' }}
          </p>
          <p class="font-body-sm text-xs text-on-surface-variant">
            {{ selectedOption ? optionResponse(selectedOption) : '' }}
          </p>
        </div>
      </div>
    </div>

    <!-- CONTEXTUAL CARD 1: Transfer Proposal (ONLY for actual transfer proposals) -->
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

    <!-- CONTEXTUAL CARD 2: Match Summary (ONLY for matches) -->
    <InboxMatchReportCard
      v-else-if="isMatch"
      :message="message"
      :clubs-map="clubsMap"
    />

    <!-- CONTEXTUAL CARD 3: Medical Report (ONLY for DM) -->
    <InboxMedicalReportCard
      v-else-if="isMedical"
      :message="message"
      :squad="squad"
    />

    <!-- CONTEXTUAL CARD 4: Locker Room Meeting (ONLY for player conversations) -->
    <InboxLockerRoomCard
      v-else-if="isLocker"
      :message="message"
      :squad="squad"
      @select-option="(opt) => $emit('select-option', opt)"
    />

    <!-- CONTEXTUAL CARD 5: Cup Draw (Knockout pairings & bracket) -->
    <InboxCupDrawCard
      v-else-if="isCupDraw"
      :message="message"
      :clubs-map="clubsMap"
    />

    <!-- Direct Action Footer (When not a proposal) -->
    <div
      v-if="!isProposal"
      class="mt-6 pt-4 border-t border-outline-variant/15 flex flex-wrap items-center justify-between gap-3 relative z-10"
    >
      <div />
      <div class="flex items-center gap-2.5">
        <button
          v-if="directActionButtonLabel"
          type="button"
          class="px-4 py-2 rounded-xl bg-secondary text-on-secondary font-headline-sm text-xs transition-all flex items-center gap-1.5 cursor-pointer font-bold shadow-sm"
          @click="handleDirectAction"
        >
          <span class="material-symbols-outlined text-[18px]">open_in_new</span>
          {{ directActionButtonLabel }}
        </button>

        <button
          type="button"
          class="px-3.5 py-2 rounded-xl bg-surface-container-high hover:bg-surface-container-highest text-on-surface font-label-md text-xs transition-colors cursor-pointer"
          @click="$emit('close')"
        >
          {{ t('inbox.actions.close') }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import ClubCrest from '@/components/app/ClubCrest.vue'
import playersRepo from '@/db/repositories/playersRepo'
import clubsRepo from '@/db/repositories/clubsRepo'
import { useActiveDb } from '@/composables/useActiveDb'
import {
  isOfferMessage,
  messageBody,
  messageSubtitle,
  messageTitle,
  offerIdFromMessage,
  optionLabel,
  optionResponse,
} from '@/utils/gameText'
import InboxTransferProposalCard from './InboxTransferProposalCard.vue'
import InboxMatchReportCard from './InboxMatchReportCard.vue'
import InboxMedicalReportCard from './InboxMedicalReportCard.vue'
import InboxLockerRoomCard from './InboxLockerRoomCard.vue'
import InboxCupDrawCard from './InboxCupDrawCard.vue'
import type { Club, InboxCategory, InboxMessage, InboxOption, Player, TransferOffer } from '@eleven/shared-types'

const props = defineProps<{
  message: InboxMessage
  squad: Player[]
  clubsMap: Record<string, Club>
  seasonLabel: string
  currentDate?: string | undefined
}>()

const emit = defineEmits<{
  (e: 'select-option', opt: InboxOption): void
  (e: 'accept-proposal', msg: InboxMessage): void
  (e: 'reject-proposal', msg: InboxMessage): void
  (e: 'negotiate-proposal', msg: InboxMessage): void
  (e: 'defer-proposal', msg: InboxMessage): void
  (e: 'close'): void
}>()

const { t, locale } = useI18n()
const router = useRouter()
const proposalResolved = ref(false)

// Classify message type accurately
const isProposal = computed(
  () => props.message.category === 'transfer' && isOfferMessage(props.message),
)

const isMatch = computed(
  () => props.message.category === 'match' || props.message.id.startsWith('inbox_match_'),
)

const isMedical = computed(
  () => props.message.category === 'medical' || props.message.id.startsWith('inbox_dm_'),
)

const isLocker = computed(
  () => props.message.category === 'locker_room' || props.message.id.startsWith('locker_'),
)

const isCupDraw = computed(() => props.message.id.includes('cup_draw'))

// State for proposal player and proposing club
const resolvedPlayer = ref<Player | null>(null)
const proposingClub = ref<Club | null>(null)
const transferOffer = ref<TransferOffer | null>(null)

async function resolveProposalDetails(): Promise<void> {
  resolvedPlayer.value = null
  proposingClub.value = null
  transferOffer.value = null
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
    transferOffer.value = offer
    resolvedPlayer.value = player ?? null
    proposingClub.value = club ?? null
  } catch (cause) {
    console.warn('Error reading the transfer offer of a message:', cause)
  }
}

onMounted(resolveProposalDetails)
watch(() => props.message.id, resolveProposalDetails)

const selectedOption = computed(() => {
  return props.message.options?.find((o) => o.id === props.message.selectedOptionId)
})

// Direct, non-generic button label based on category / route
const directActionButtonLabel = computed(() => {
  if (props.message.actionRoute === '/game/transfers' || props.message.category === 'transfer') {
    return t('inbox.actions.goToMarket')
  }
  if (props.message.category === 'medical') {
    return t('inbox.actions.viewMedical')
  }
  if (props.message.category === 'match') {
    return t('inbox.actions.viewMatch')
  }
  if (props.message.category === 'scout') {
    return t('inbox.actions.viewScout')
  }
  if (props.message.category === 'finance') {
    return t('inbox.actions.viewFinances')
  }
  if (props.message.category === 'youth') {
    return t('inbox.actions.viewYouth')
  }
  if (props.message.actionRoute) {
    return t('inbox.actions.viewSquad')
  }
  return null
})

function handleDirectAction(): void {
  if (props.message.actionRoute) {
    router.push(props.message.actionRoute)
  } else if (props.message.category === 'transfer') {
    router.push({ name: 'transfers' })
  } else if (props.message.category === 'medical') {
    router.push({ name: 'squad' })
  } else if (props.message.category === 'scout') {
    router.push({ name: 'scout' })
  } else if (props.message.category === 'finance') {
    router.push({ name: 'finances' })
  }
}

function categoryLabel(category: InboxCategory): string {
  const key = `inbox.categoryBadges.${category}`
  const val = t(key)
  return val !== key ? val : category.toUpperCase()
}

function categoryBadgeStyle(category: InboxCategory): string {
  switch (category) {
    case 'transfer':
      return 'bg-secondary-container/20 text-secondary'
    case 'medical':
      return 'bg-error-container/30 text-error'
    case 'finance':
      return 'bg-tertiary-container/20 text-tertiary'
    case 'scout':
      return 'bg-secondary-fixed-dim/20 text-secondary'
    case 'match':
      return 'bg-primary-container/20 text-primary'
    case 'press':
      return 'bg-secondary/20 text-secondary'
    default:
      return 'bg-surface-container-highest text-on-surface-variant'
  }
}

function categoryIcon(category: InboxCategory): string {
  switch (category) {
    case 'transfer':
      return 'swap_horiz'
    case 'medical':
      return 'healing'
    case 'finance':
      return 'account_balance_wallet'
    case 'scout':
      return 'visibility'
    case 'match':
      return 'sports_soccer'
    case 'press':
      return 'mic'
    default:
      return 'mail'
  }
}

function formatCleanDate(iso?: string): string {
  if (!iso) return ''
  try {
    const dt = new Date(iso)
    if (isNaN(dt.getTime())) return iso.slice(0, 10)
    return dt.toLocaleDateString(locale.value, { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' })
  } catch {
    return iso ? iso.slice(0, 10) : ''
  }
}
</script>
