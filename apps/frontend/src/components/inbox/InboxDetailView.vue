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
        {{ message.title }}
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
              {{ message.subtitle }}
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
      <p v-if="message.body" class="whitespace-pre-line text-on-surface-variant">
        {{ message.body }}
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
            <span>{{ opt.label }}</span>
            <span class="material-symbols-outlined text-[16px] text-outline">chevron_right</span>
          </button>
        </div>
        <div
          v-else
          class="p-4 rounded-xl bg-primary/10 border border-primary/25 space-y-1.5"
        >
          <p class="font-headline-sm text-xs text-primary font-bold">
            {{ selectedOption?.label }}
          </p>
          <p class="font-body-sm text-xs text-on-surface-variant">
            {{ selectedOption?.responseMessage }}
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

console.log(props.clubsMap)

const emit = defineEmits<{
  (e: 'select-option', opt: InboxOption): void
  (e: 'accept-proposal', msg: InboxMessage): void
  (e: 'reject-proposal', msg: InboxMessage): void
  (e: 'negotiate-proposal', msg: InboxMessage): void
  (e: 'defer-proposal', msg: InboxMessage): void
  (e: 'close'): void
}>()

const { t } = useI18n()
const router = useRouter()
const proposalResolved = ref(false)

// Classify message type accurately
const isProposal = computed(() => {
  if (props.message.category !== 'transfer') return false
  const title = props.message.title.toLowerCase()
  return (
    title.includes('proposta') ||
    title.includes('oferta') ||
    title.includes('bid') ||
    title.includes('offer') ||
    props.message.id.startsWith('inbox_offer_')
  )
})

const isMatch = computed(() => {
  return (
    props.message.category === 'match' ||
    props.message.id.startsWith('inbox_match_') ||
    props.message.title.toLowerCase().startsWith('resultado:')
  )
})

const isMedical = computed(() => {
  return (
    props.message.category === 'medical' ||
    props.message.id.startsWith('inbox_dm_') ||
    props.message.title.toLowerCase().startsWith('dm:') ||
    props.message.title.toLowerCase().includes('lesionado')
  )
})

const isLocker = computed(() => {
  return (
    props.message.category === 'locker_room' ||
    props.message.id.startsWith('locker_') ||
    props.message.title.toLowerCase().startsWith('conversa com')
  )
})

const isCupDraw = computed(() => {
  return (
    props.message.id.includes('cup_draw') ||
    (props.message.category === 'competition' && props.message.title.toLowerCase().includes('sorte')) ||
    props.message.title.toLowerCase().includes('sorteada')
  )
})

// State for proposal player and proposing club
const resolvedPlayer = ref<Player | null>(null)
const proposingClub = ref<Club | null>(null)
const transferOffer = ref<TransferOffer | null>(null)

async function resolveProposalDetails() {
  if (!isProposal.value) {
    resolvedPlayer.value = null
    proposingClub.value = null
    transferOffer.value = null
    return
  }

  // 1. Direct offer from DB if offer message
  if (props.message.id.startsWith('inbox_offer_')) {
    const offerId = props.message.id.replace('inbox_offer_', '')
    try {
      const { activeDb } = useActiveDb()
      if (activeDb.value) {
        const offer = await activeDb.value.table<TransferOffer, string>('transfer_offers').get(offerId)
        if (offer) {
          transferOffer.value = offer
          if (offer.playerId) {
            const p = await playersRepo.getById(offer.playerId)
            if (p) resolvedPlayer.value = p
          }
          if (offer.fromClubId) {
            const c = props.clubsMap[offer.fromClubId] || (await clubsRepo.getById(offer.fromClubId))
            if (c) proposingClub.value = c
          }
          if (resolvedPlayer.value && proposingClub.value) return
        }
      }
    } catch (e) {
      console.warn('Error reading transfer_offer from db:', e)
    }
  }

  // 2. Search for player across all players in DB (so transferred players are still found!)
  try {
    const titleLower = props.message.title.toLowerCase()
    const allPlayers = await playersRepo.getAll()
    const match = allPlayers.find(
      (p) =>
        titleLower.includes(p.name.toLowerCase()) ||
        (p.displayName && titleLower.includes(p.displayName.toLowerCase())),
    )
    if (match) {
      resolvedPlayer.value = match
    } else {
      const inSquad = props.squad.find((p) => titleLower.includes(p.name.toLowerCase()))
      resolvedPlayer.value = inSquad ?? null
    }
  } catch {
    resolvedPlayer.value = null
  }

  // 3. Search for proposing club from message subtitle or all clubs
  try {
    const subLower = props.message.subtitle.toLowerCase()
    const allClubs = Object.values(props.clubsMap).length > 0 ? Object.values(props.clubsMap) : await clubsRepo.getAll()
    const matchClub = allClubs.find(
      (c) =>
        subLower.includes(c.name.toLowerCase()) ||
        (c.shortName && subLower.includes(c.shortName.toLowerCase())),
    )
    if (matchClub) {
      proposingClub.value = matchClub
    }
  } catch {
    proposingClub.value = null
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
    return dt.toLocaleDateString([], { day: '2-digit', month: 'short', year: 'numeric' })
  } catch {
    return iso ? iso.slice(0, 10) : ''
  }
}
</script>
