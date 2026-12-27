<template>
  <div class="flex flex-col w-full text-on-surface">
    <!-- Operational Sub-Header & Controls -->
    <InboxHeader
      v-model:search-query="searchQuery"
      v-model:selected-category="selectedCategory"
      :unread-count="unreadCount"
      :filter-tabs="filterTabs"
      @mark-all-read="markAllRead"
    />

    <!-- Main Split-Pane Workspace -->
    <div class="grid grid-cols-1 lg:grid-cols-12 w-full gap-6 p-4 lg:p-6 bg-surface min-h-[calc(100vh-160px)]">
      <!-- LEFT PANE: Operational Feed (4 cols) -->
      <div class="lg:col-span-4 xl:col-span-4">
        <InboxFeedList
          :messages="filteredMessages"
          :active-id="activeMessage?.id ?? null"
          :current-time-formatted="currentTimeFormatted"
          @select="selectMessage"
        />
      </div>

      <!-- RIGHT PANE: Selected Message Telemetry & Action Hub (8 cols) -->
      <div class="lg:col-span-8 xl:col-span-8">
        <InboxDetailView
          v-if="activeMessage"
          :message="activeMessage"
          :squad="squad"
          :clubs-map="clubMap"
          :season-label="currentSeasonLabel"
          :current-date="saveStore.currentSave?.currentDate ?? new Date().toISOString()"
          @select-option="handleSelectOption"
          @accept-proposal="handleAcceptProposal"
          @reject-proposal="handleRejectProposal"
          @negotiate-proposal="handleNegotiateProposal"
          @defer-proposal="handleDeferProposal"
          @close="activeMessage = null"
        />

        <!-- Empty State when No Message Selected -->
        <div
          v-else
          class="flex flex-col items-center justify-center bg-surface-container-low rounded-2xl p-12 text-center border border-outline-variant/15 min-h-[500px]"
        >
          <div class="w-16 h-16 rounded-2xl bg-surface-container-high flex items-center justify-center text-outline mb-4">
            <span class="material-symbols-outlined text-[36px]">mark_email_read</span>
          </div>
          <h3 class="font-headline-sm text-lg text-on-surface mb-1">
            {{ t('inbox.title') }}
          </h3>
          <p class="font-body-sm text-sm text-on-surface-variant max-w-md">
            {{ t('inbox.selectMessagePrompt') }}
          </p>
        </div>
      </div>
    </div>

    <!-- Negotiation Modal from Inbox -->
    <TransferNegotiationModal
      v-if="isNegotiationOpen && negotiationPlayer && negotiationBuyerClub && currentClub"
      mode="counter"
      :player="negotiationPlayer"
      :seller-club="currentClub"
      :buyer-club="negotiationBuyerClub"
      :incoming-offer="negotiationOffer"
      :action-busy="actionBusy"
      :modal-error="modalError"
      :current-date="saveStore.currentSave?.currentDate ?? new Date().toISOString()"
      @close="isNegotiationOpen = false"
      @submit-counter="handleCounterSubmit"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useSaveStore } from '@/stores/useSaveStore'
import { useCurrentSeasonLabel } from '@/composables/useCurrentSeasonLabel'
import { useTransferStore } from '@/stores/useTransferStore'
import inboxRepo from '@/db/repositories/inboxRepo'
import playersRepo from '@/db/repositories/playersRepo'
import clubsRepo from '@/db/repositories/clubsRepo'
import InboxHeader from '@/components/inbox/InboxHeader.vue'
import InboxFeedList from '@/components/inbox/InboxFeedList.vue'
import InboxDetailView from '@/components/inbox/InboxDetailView.vue'
import TransferNegotiationModal from '@/components/transfer/TransferNegotiationModal.vue'
import { useActiveDb } from '@/composables/useActiveDb'
import type { Club, InboxCategory, InboxMessage, InboxOption, Player, TransferInstallment, TransferOffer } from '@eleven/shared-types'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const saveStore = useSaveStore()
const transferStore = useTransferStore()

const messages = ref<InboxMessage[]>([])
const squad = ref<Player[]>([])
const clubMap = ref<Record<string, Club>>({})
const selectedCategory = ref<'all' | InboxCategory>('all')
const searchQuery = ref('')
const activeMessage = ref<InboxMessage | null>(null)

const isNegotiationOpen = ref(false)
const negotiationPlayer = ref<Player | null>(null)
const negotiationBuyerClub = ref<Club | null>(null)
const negotiationOffer = ref<TransferOffer | null>(null)
const actionBusy = ref(false)
const modalError = ref('')

const playerClubId = computed(() => saveStore.currentSave?.playerClubId ?? null)
const currentClub = computed(() => (playerClubId.value ? clubMap.value[playerClubId.value] ?? null : null))
const currentSeasonLabel = useCurrentSeasonLabel()

const currentTimeFormatted = computed(() => {
  const dObj = saveStore.currentSave?.currentDate ? new Date(saveStore.currentSave.currentDate) : new Date()
  return dObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
})

const unreadCount = computed(() => messages.value.filter((m) => !m.read).length)

const filterTabs = computed(() => [
  { id: 'all' as const, label: t('inbox.categories.all'), count: messages.value.length, dotClass: '' },
  { id: 'transfer' as const, label: t('inbox.categories.transfer'), count: messages.value.filter((m) => m.category === 'transfer').length, dotClass: 'bg-secondary-container' },
  { id: 'medical' as const, label: t('inbox.categories.medical'), count: messages.value.filter((m) => m.category === 'medical').length, dotClass: 'bg-error' },
  { id: 'finance' as const, label: t('inbox.categories.finance'), count: messages.value.filter((m) => m.category === 'finance').length, dotClass: 'bg-tertiary-container' },
  { id: 'scout' as const, label: t('inbox.categories.scout'), count: messages.value.filter((m) => m.category === 'scout').length, dotClass: 'bg-tertiary' },
  { id: 'match' as const, label: t('inbox.categories.match'), count: messages.value.filter((m) => m.category === 'match').length, dotClass: 'bg-primary' },
  { id: 'press' as const, label: t('inbox.categories.press'), count: messages.value.filter((m) => m.category === 'press').length, dotClass: 'bg-secondary' },
])

const filteredMessages = computed(() => {
  let list = messages.value
  if (selectedCategory.value !== 'all') {
    list = list.filter((m) => m.category === selectedCategory.value)
  }
  if (searchQuery.value.trim()) {
    const q = searchQuery.value.trim().toLowerCase()
    list = list.filter(
      (m) =>
        m.title.toLowerCase().includes(q) ||
        m.subtitle.toLowerCase().includes(q) ||
        (m.body && m.body.toLowerCase().includes(q)),
    )
  }
  return list
})

async function selectMessage(msg: InboxMessage): Promise<void> {
  if (!msg.read) {
    await inboxRepo.markAsRead(msg.id)
    msg.read = true
  }
  activeMessage.value = msg
}

async function markAllRead(): Promise<void> {
  if (!playerClubId.value) return
  await inboxRepo.markAllAsRead(playerClubId.value)
  messages.value = messages.value.map((m) => ({ ...m, read: true }))
}

async function handleSelectOption(opt: InboxOption): Promise<void> {
  if (!activeMessage.value) return
  const msg = activeMessage.value
  msg.selectedOptionId = opt.id
  await inboxRepo.update(msg.id, { selectedOptionId: opt.id, read: true })

  if (opt.playerId) {
    const p = await playersRepo.getById(opt.playerId)
    if (p) {
      const newMorale = Math.max(0, Math.min(100, (p.morale ?? 70) + (opt.moraleDelta ?? 0)))
      await playersRepo.update(p.id, { morale: newMorale })
    }
  } else if (opt.moraleDelta && playerClubId.value) {
    const clubSquad = await playersRepo.getByClubId(playerClubId.value)
    for (const p of clubSquad) {
      const newMorale = Math.max(0, Math.min(100, (p.morale ?? 70) + opt.moraleDelta))
      await playersRepo.update(p.id, { morale: newMorale })
    }
  }
  if (playerClubId.value) {
    squad.value = await playersRepo.getByClubId(playerClubId.value)
  }
}

const { activeDb } = useActiveDb()

async function handleAcceptProposal(msg: InboxMessage): Promise<void> {
  try {
    if (msg.id.startsWith('inbox_offer_')) {
      const offerId = msg.id.replace('inbox_offer_', '')
      await transferStore.acceptOffer(offerId)
      // The player may refuse the move: the offer is then rejected instead of completed
      const offer = await activeDb.value?.transfer_offers.get(offerId)
      if (offer?.status === 'rejected') throw new Error(offer.responseReason)
    }
  } catch (err) {
    const reason = err instanceof Error ? err.message : ''
    window.alert(`${t('transfers.actionFailed')}\n${reason}`)
    await loadInboxData()
    return
  }
  msg.selectedOptionId = 'accepted'
  msg.read = true
  await inboxRepo.update(msg.id, { read: true, selectedOptionId: 'accepted' })
  activeMessage.value = msg
  await loadInboxData()
  const reloaded = messages.value.find((m) => m.id === msg.id)
  if (reloaded) {
    activeMessage.value = reloaded
  }
}

async function handleRejectProposal(msg: InboxMessage): Promise<void> {
  try {
    if (msg.id.startsWith('inbox_offer_')) {
      const offerId = msg.id.replace('inbox_offer_', '')
      await transferStore.rejectOffer(offerId)
    }
  } catch (err) {
    console.warn('Reject offer error or fallback:', err)
  }
  msg.selectedOptionId = 'rejected'
  msg.read = true
  await inboxRepo.update(msg.id, { read: true, selectedOptionId: 'rejected' })
  activeMessage.value = msg
  await loadInboxData()
  const reloaded = messages.value.find((m) => m.id === msg.id)
  if (reloaded) {
    activeMessage.value = reloaded
  }
}

async function handleNegotiateProposal(msg: InboxMessage): Promise<void> {
  modalError.value = ''
  actionBusy.value = false
  const db = activeDb.value

  let offer: TransferOffer | undefined
  if (db) {
    if (msg.id.startsWith('inbox_offer_')) {
      const offerId = msg.id.replace('inbox_offer_', '')
      offer = await db.table<TransferOffer>('transfer_offers').get(offerId)
    }
    if (!offer) {
      const allOffers = await db.table<TransferOffer>('transfer_offers').toArray()
      offer = allOffers.find(
        (o) =>
          (o.toClubId === playerClubId.value || o.fromClubId === playerClubId.value) &&
          (o.status === 'pending' || o.status === 'countered'),
      )
    }
  }

  if (offer) {
    negotiationOffer.value = offer
    negotiationPlayer.value = (await playersRepo.getById(offer.playerId)) ?? null
    negotiationBuyerClub.value = clubMap.value[offer.fromClubId] ?? null
  } else {
    const foundPlayer = squad.value.find((p) => msg.title.includes(p.name) || msg.subtitle.includes(p.name))
    negotiationPlayer.value = foundPlayer ?? squad.value[0] ?? null
    const otherClub = Object.values(clubMap.value).find(
      (c) => c.id !== playerClubId.value && (msg.subtitle.includes(c.name) || msg.subtitle.includes(c.shortName)),
    )
    negotiationBuyerClub.value = otherClub ?? Object.values(clubMap.value)[0] ?? null
    negotiationOffer.value = null
  }

  if (negotiationPlayer.value && negotiationBuyerClub.value) {
    isNegotiationOpen.value = true
  }
}

async function handleDeferProposal(msg: InboxMessage): Promise<void> {
  msg.selectedOptionId = 'deferred'
  await inboxRepo.update(msg.id, { selectedOptionId: 'deferred', read: true })
}

async function handleCounterSubmit(counterData: {
  offerId: string
  fee: number
  downpayment?: number
  schedule: TransferInstallment[]
  bonuses?: { championsLeague?: boolean; goals15?: boolean }
  sellOnClause?: number
  responseScheduledDate: string
  delayHours: number
}): Promise<void> {
  actionBusy.value = true
  modalError.value = ''
  try {
    await transferStore.counterOffer(counterData.offerId, counterData)
    if (activeMessage.value) {
      activeMessage.value.selectedOptionId = 'countered'
      await inboxRepo.update(activeMessage.value.id, { selectedOptionId: 'countered' })
    }
    await loadInboxData()
  } catch (err) {
    modalError.value = err instanceof Error ? err.message : t('transfers.actionFailed')
  } finally {
    actionBusy.value = false
  }
}

async function loadInboxData() {
  const clubId = playerClubId.value
  const [allClubs, clubInbox, clubSquad] = await Promise.all([
    clubsRepo.getAll(),
    clubId ? inboxRepo.getByClubId(clubId) : Promise.resolve([]),
    clubId ? playersRepo.getByClubId(clubId) : Promise.resolve([]),
  ])

  const map: Record<string, Club> = {}
  for (const c of allClubs) map[c.id] = c
  clubMap.value = map

  messages.value = clubInbox.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
  squad.value = clubSquad

  const targetId = (route.query.messageId as string) || null
  if (targetId) {
    const found = messages.value.find((m) => m.id === targetId)
    if (found) {
      activeMessage.value = found
      if (!found.read) {
        await inboxRepo.markAsRead(found.id)
        found.read = true
      }
      return
    }
  }

  if (messages.value.length > 0 && !activeMessage.value) {
    activeMessage.value = messages.value[0] ?? null
  }
}

watch(
  () => route.query.messageId,
  async (newId) => {
    if (newId) {
      const found = messages.value.find((m) => m.id === newId)
      if (found) {
        activeMessage.value = found
        if (!found.read) {
          await inboxRepo.markAsRead(found.id)
          found.read = true
        }
      }
    }
  },
)

onMounted(loadInboxData)
watch(() => saveStore.currentSave?.currentDate, loadInboxData)
</script>
