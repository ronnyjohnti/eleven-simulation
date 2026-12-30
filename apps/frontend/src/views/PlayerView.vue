<template>
  <PageShell>
    <div v-if="loading" class="flex items-center justify-center min-h-[300px] text-outline text-body-md font-medium">
      {{ t('common.loading') }}
    </div>

    <div v-else-if="!player" class="flex flex-col items-center justify-center min-h-[300px] gap-3 text-outline">
      <span class="material-symbols-outlined text-4xl">person_off</span>
      <p class="text-body-md font-medium">{{ t('common.empty') }}</p>
      <RouterLink
        :to="{ name: 'squad' }"
        class="px-4 py-2 rounded bg-surface-container border border-outline-variant hover:border-primary text-primary text-label-xs font-bold uppercase tracking-wider"
      >
        {{ t('squad.title') }}
      </RouterLink>
    </div>

    <div v-else class="flex flex-col gap-5">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <RouterLink
          :to="{ name: 'squad' }"
          class="flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
        >
          <span class="material-symbols-outlined text-[18px]">arrow_back</span>
          {{ t('squad.title') }}
        </RouterLink>
        <RowButton v-if="canPropose" icon="handshake" tone="primary" @click="startProposal">
          {{ t('player.offers.make') }}
        </RowButton>
      </div>

      <PlayerHeroHeader :player="player" :club="club" :owner="owner" />
      <TabsNav :tabs="tabs" :model-value="tab" @update:model-value="openTab" />

      <PlayerOverview
        v-if="tab === 'overview'"
        :player="player"
        :history="history"
        :season-id="seasonId"
        :development-club="isOwnPlayer ? club : null"
      />
      <div v-else-if="tab === 'attributes'" class="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
        <PlayerAttributesMatrix :attributes="player.attributes" />
        <PlayerPositionsPitch :positions="player.positions" />
      </div>
      <PlayerContractTab
        v-else-if="tab === 'contract'"
        v-model:proposal="proposal"
        :player="player"
        :clubs="clubs"
        :club-name="clubName"
        :is-own-player="isOwnPlayer"
        @changed="load"
      />
      <template v-else>
        <PlayerHistoryTable
          :history="history"
          :clubs="clubs"
          :competition-names="competitionNames"
        />
        <PlayerTransfers :transfers="transfers" :clubs="clubs" />
        <PlayerAwards :awards="player.awards ?? []" :club-names="clubNames" />
      </template>
    </div>
  </PageShell>
</template>

<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { Club, Competition, Player, PlayerHistoryEntry, TransferRecord } from '@eleven/shared-types'
import { currentSeasonCompetitions, isBorrowed, ownerIdOf } from '@eleven/simulation-engine'
import playersRepo from '@/db/repositories/playersRepo'
import clubsRepo from '@/db/repositories/clubsRepo'
import competitionsRepo from '@/db/repositories/competitionsRepo'
import { useSaveStore } from '@/stores/useSaveStore'
import { useTransferStore } from '@/stores/useTransferStore'
import PageShell from '@/components/base/PageShell.vue'
import PlayerHeroHeader from '@/components/player/PlayerHeroHeader.vue'
import PlayerAttributesMatrix from '@/components/player/PlayerAttributesMatrix.vue'
import PlayerAwards from '@/components/player/PlayerAwards.vue'
import PlayerHistoryTable from '@/components/player/PlayerHistoryTable.vue'
import PlayerContractTab from '@/components/player/PlayerContractTab.vue'
import PlayerOverview from '@/components/player/PlayerOverview.vue'
import PlayerTransfers from '@/components/player/PlayerTransfers.vue'
import TabsNav from '@/components/app/TabsNav.vue'
import RowButton from '@/components/app/RowButton.vue'
import PlayerPositionsPitch from '@/components/player/PlayerPositionsPitch.vue'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const saveStore = useSaveStore()
const transferStore = useTransferStore()

const player = ref<Player | null>(null)
const clubs = shallowRef<Club[]>([])
const proposal = ref<'permanent' | 'loan' | null>(null)
const history = ref<PlayerHistoryEntry[]>([])
const transfers = shallowRef<TransferRecord[]>([])
const clubNames = computed(() => new Map(clubs.value.map((item) => [item.id, item.name])))
const clubName = (id: string) => clubNames.value.get(id) ?? id
const club = computed(() => clubs.value.find(({ id }) => id === player.value?.clubId) ?? null)
/** Who has the contract of the player, when he is on loan. */
const owner = computed(() => {
  const { value } = player
  return value && isBorrowed(value)
    ? (clubs.value.find(({ id }) => id === ownerIdOf(value)) ?? null)
    : null
})
const competitions = shallowRef<Competition[]>([])
const competitionNames = computed(
  () => new Map(competitions.value.map((item) => [item.id, item.name])),
)
/** The season of the league he plays, or else the newest one. */
const seasonId = computed(() => {
  const current = currentSeasonCompetitions(competitions.value)
  const league = current.find(
    ({ type, clubIds }) => type === 'league' && clubIds.includes(player.value?.clubId ?? ''),
  )
  return league?.seasonId ?? history.value.map((entry) => entry.seasonId).sort().at(-1) ?? ''
})
const loading = ref(true)

const isOwnPlayer = computed(
  () =>
    Boolean(
      player.value &&
        saveStore.currentSave?.playerClubId &&
        player.value.clubId === saveStore.currentSave.playerClubId,
    ),
)

/** Who is on loan at another club comes back before he is negotiated. */
const canPropose = computed(
  () =>
    player.value !== null &&
    !player.value.retired &&
    !player.value.preContract &&
    !isOwnPlayer.value &&
    !isBorrowed(player.value) &&
    !saveStore.currentSave?.manager?.dismissal,
)

const TABS = [
  { id: 'overview', icon: 'dashboard' },
  { id: 'attributes', icon: 'dataset' },
  { id: 'contract', icon: 'history_edu' },
  { id: 'history', icon: 'table_chart' },
] as const
type TabId = (typeof TABS)[number]['id']

/** Offers of this player that wait for the manager. */
const waitingOffers = computed(
  () =>
    transferStore.offers.filter(
      ({ playerId, toClubId, status }) =>
        status === 'pending' &&
        playerId === player.value?.id &&
        toClubId === saveStore.currentSave?.playerClubId,
    ).length,
)
const tabs = computed(() =>
  TABS.map((item) => ({
    ...item,
    label: t(`player.tabs.${item.id}`),
    badge: item.id === 'contract' ? waitingOffers.value : 0,
  })),
)
const tab = computed<TabId>(
  () => TABS.find((item) => item.id === route.query.tab)?.id ?? 'overview',
)
function openTab(id: TabId) {
  void router.replace({ query: { ...route.query, tab: id } })
}

/** The offer is written, and then followed, where the contract is. */
function startProposal() {
  proposal.value = 'permanent'
  openTab('contract')
}

async function load(): Promise<void> {
  const id = String(route.params.id)
  try {
    const [loaded, allClubs, allCompetitions, moves] = await Promise.all([
      playersRepo.getById(id),
      clubsRepo.getAll(),
      competitionsRepo.getAll(),
      playersRepo.getTransfers(id),
    ])
    const seasons = loaded ? await playersRepo.getWholeHistory(loaded) : []
    // Another player may have been opened meanwhile
    if (route.params.id !== id) return
    clubs.value = allClubs
    history.value = seasons
    transfers.value = moves
    competitions.value = allCompetitions
    player.value = loaded ?? null
  } catch (e) {
    console.error(e)
  } finally {
    loading.value = false
  }
}

// The search links from one player straight to another, which keeps this same screen open
watch(
  () => (route.name === 'player' ? route.params.id : null),
  (id) => {
    if (!id) return
    proposal.value = null
    void load()
  },
  { immediate: true },
)
watch(
  () => saveStore.currentSave?.currentDate,
  () => {
    if (route.name === 'player') void load()
    const clubId = saveStore.currentSave?.playerClubId
    if (clubId) void transferStore.loadTransferData(clubId)
  },
  { immediate: true },
)
</script>
