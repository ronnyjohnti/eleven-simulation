<template>
  <PageShell>
    <div v-if="loading" class="flex items-center justify-center min-h-[300px] text-outline text-body-md font-medium">
      {{ t('common.loading') }}
    </div>

    <div v-else-if="!player" class="flex flex-col items-center justify-center min-h-[300px] gap-3 text-outline">
      <span class="material-symbols-outlined text-4xl">person_off</span>
      <p class="text-body-md font-medium">{{ t('common.empty') }}</p>
      <router-link
        :to="{ name: 'squad' }"
        class="px-4 py-2 rounded bg-surface-container border border-outline-variant hover:border-primary text-primary text-label-xs font-bold uppercase tracking-wider"
      >
        {{ t('squad.title') }}
      </router-link>
    </div>

    <div v-else class="flex flex-col gap-6">
      <!-- Top Navigation & Breadcrumbs -->
      <section class="flex items-center justify-between gap-4 pb-2 border-b border-outline-variant/40">
        <router-link
          :to="{ name: 'squad' }"
          class="flex items-center gap-1.5 text-primary hover:underline text-label-md font-label-md uppercase tracking-wider font-bold"
        >
          <span class="material-symbols-outlined text-[18px]">arrow_back</span>
          <span>{{ t('squad.title') }}</span>
        </router-link>

        <div class="flex items-center gap-2 text-label-xs font-label-xs text-outline">
          <span class="text-on-surface font-semibold">{{ player.name }}</span>
          <span v-if="player.shirtNumber != null" class="text-secondary font-bold">#{{ player.shirtNumber }}</span>
          <RowButton v-if="canPropose" icon="handshake" tone="primary" @click="proposal = 'permanent'">
            {{ t('player.offers.make') }}
          </RowButton>
        </div>
      </section>

      <!-- SECTION 1: Hero Header & Player Identity Banner -->
      <PlayerHeroHeader :player="player" :club="club" :owner="owner" />

      <PlayerOffers
        v-model:proposal="proposal"
        :player="player"
        :clubs="clubs"
        :club-name="clubName"
        @changed="load"
      />

      <!-- SECTION 2: Bento Grid (Left Analytics, Right Contracts & Positions) -->
      <div class="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <!-- Left Column (8 cols): Radar, Matrix & Performance History -->
        <div class="xl:col-span-8 flex flex-col gap-6">
          <PlayerAttributesRadar
            :attributes="player.attributes"
            :is-goalkeeper="player.positions[0]?.code === 'GK'"
          />
          <PlayerAttributesMatrix :attributes="player.attributes" />
          <PlayerHistoryTable
            :history="history"
            :club-names="clubNames"
            :competition-names="competitionNames"
          />
          <PlayerAwards :awards="player.awards ?? []" :club-names="clubNames" />
        </div>

        <!-- Right Column (4 cols): Financial Dock & Pitch Versatility -->
        <div class="xl:col-span-4 flex flex-col gap-6">
          <PlayerLoanCard
            v-if="player.loan && isBorrowed(player)"
            :player="player"
            :loan="player.loan"
            :club-name="clubName"
            @propose="proposal = $event"
            @changed="load"
          />
          <PlayerContractCard
            :player="player"
            :club-name="clubName"
            :is-own-player="isOwnPlayer"
            :action-busy="actionBusy"
            :show-renew-form="showRenewForm"
            :confirming-release="confirmingRelease"
            :renew-salary="renewSalary"
            :renew-years="renewYears"
            :feedback-msg="feedbackMsg"
            :feedback-type="feedbackType"
            @open-renew="openRenewForm"
            @cancel-renew="showRenewForm = false"
            @submit-renew="handleRenew"
            @ask-release="confirmingRelease = true"
            @confirm-release="handleRelease"
            @cancel-release="confirmingRelease = false"
            @update:renew-salary="renewSalary = $event"
            @update:renew-years="renewYears = $event"
          />
          <PlayerListingCard v-if="isOwnPlayer && !isBorrowed(player)" :player="player" @updated="player = $event" />
          <PlayerDevelopmentCard v-if="isOwnPlayer && club" :player="player" :club="club" />
          <PlayerPositionsPitch :positions="player.positions" />
        </div>
      </div>
    </div>
  </PageShell>
</template>

<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { Club, Player, PlayerHistoryEntry } from '@eleven/shared-types'
import { isBorrowed, ownerIdOf } from '@eleven/simulation-engine'
import playersRepo from '@/db/repositories/playersRepo'
import clubsRepo from '@/db/repositories/clubsRepo'
import competitionsRepo from '@/db/repositories/competitionsRepo'
import { useSaveStore } from '@/stores/useSaveStore'
import { useTransferStore } from '@/stores/useTransferStore'
import PageShell from '@/components/base/PageShell.vue'
import PlayerHeroHeader from '@/components/player/PlayerHeroHeader.vue'
import PlayerAttributesRadar from '@/components/player/PlayerAttributesRadar.vue'
import PlayerAttributesMatrix from '@/components/player/PlayerAttributesMatrix.vue'
import PlayerAwards from '@/components/player/PlayerAwards.vue'
import PlayerHistoryTable from '@/components/player/PlayerHistoryTable.vue'
import PlayerContractCard from '@/components/player/PlayerContractCard.vue'
import PlayerLoanCard from '@/components/player/PlayerLoanCard.vue'
import PlayerOffers from '@/components/player/PlayerOffers.vue'
import RowButton from '@/components/app/RowButton.vue'
import PlayerListingCard from '@/components/player/PlayerListingCard.vue'
import PlayerDevelopmentCard from '@/components/player/PlayerDevelopmentCard.vue'
import PlayerPositionsPitch from '@/components/player/PlayerPositionsPitch.vue'
import { errorText, formatMonthlyWage, toMonthlyWage, toWeeklyWage } from '@/utils/gameText'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const saveStore = useSaveStore()
const transferStore = useTransferStore()

const player = ref<Player | null>(null)
const clubs = shallowRef<Club[]>([])
const proposal = ref<'permanent' | 'loan' | null>(null)
const history = ref<PlayerHistoryEntry[]>([])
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
const competitionNames = ref(new Map<string, string>())
const loading = ref(true)
const showRenewForm = ref(false)
const confirmingRelease = ref(false)
const renewSalary = ref(0)
const renewYears = ref(2)
const actionBusy = ref(false)
const feedbackMsg = ref('')
const feedbackType = ref<'success' | 'error'>('success')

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
    !isOwnPlayer.value &&
    !isBorrowed(player.value) &&
    !saveStore.currentSave?.manager?.dismissal,
)

function openRenewForm(): void {
  if (!player.value) return
  renewSalary.value = Math.max(500, Math.round(toMonthlyWage(player.value.salary) * 1.1))
  renewYears.value = 2
  showRenewForm.value = true
  confirmingRelease.value = false
  feedbackMsg.value = ''
}

async function handleRenew(): Promise<void> {
  if (!player.value || !saveStore.currentSave) return
  actionBusy.value = true
  feedbackMsg.value = ''
  try {
    const res = await transferStore.renewContract(
      player.value.id,
      toWeeklyWage(renewSalary.value),
      renewYears.value,
      saveStore.currentSave.currentDate,
    )
    if (res.accepted) {
      player.value = (await playersRepo.getById(player.value.id)) ?? player.value
      showRenewForm.value = false
      feedbackType.value = 'success'
      feedbackMsg.value = t('player.renewSuccess')
    } else {
      feedbackType.value = 'error'
      const requested = res.requestedSalary
        ? ` (${formatMonthlyWage(res.requestedSalary)})`
        : ''
      feedbackMsg.value = `${t('player.renewRejected')}${requested}`
    }
  } catch (e) {
    feedbackType.value = 'error'
    feedbackMsg.value = errorText(e, 'player.renewRejected')
  } finally {
    actionBusy.value = false
  }
}

async function handleRelease(): Promise<void> {
  if (!player.value) return
  actionBusy.value = true
  feedbackMsg.value = ''
  try {
    await transferStore.releaseClubPlayer(player.value.id)
    confirmingRelease.value = false
    await router.push({ name: 'squad' })
  } catch (e) {
    feedbackType.value = 'error'
    feedbackMsg.value = errorText(e, 'player.releaseError')
  } finally {
    actionBusy.value = false
  }
}

async function load(): Promise<void> {
  const id = String(route.params.id)
  try {
    const [loaded, allClubs, competitions] = await Promise.all([
      playersRepo.getById(id),
      clubsRepo.getAll(),
      competitionsRepo.getAll(),
    ])
    const seasons = loaded ? await playersRepo.getWholeHistory(loaded) : []
    // Another player may have been opened meanwhile
    if (route.params.id !== id) return
    clubs.value = allClubs
    history.value = seasons
    competitionNames.value = new Map(competitions.map((item) => [item.id, item.name]))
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
    showRenewForm.value = false
    confirmingRelease.value = false
    feedbackMsg.value = ''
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
