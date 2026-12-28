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
        </div>
      </section>

      <!-- SECTION 1: Hero Header & Player Identity Banner -->
      <PlayerHeroHeader :player="player" :club="club" />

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
          <PlayerContractCard
            :player="player"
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
          <PlayerListingCard v-if="isOwnPlayer" :player="player" @updated="player = $event" />
          <PlayerDevelopmentCard v-if="isOwnPlayer && club" :player="player" :club="club" />
          <PlayerPositionsPitch :positions="player.positions" />
        </div>
      </div>
    </div>
  </PageShell>
</template>

<script setup lang="ts">
import { computed, ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { Club, Player, PlayerHistoryEntry } from '@eleven/shared-types'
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
const club = ref<Club | null>(null)
const history = ref<PlayerHistoryEntry[]>([])
const clubNames = ref(new Map<string, string>())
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

onMounted(async () => {
  const id = route.params.id as string
  try {
    const p = await playersRepo.getById(id)
    player.value = p ?? null
    if (!p) return
    const [clubs, competitions, seasons] = await Promise.all([
      clubsRepo.getAll(),
      competitionsRepo.getAll(),
      playersRepo.getWholeHistory(p),
    ])
    club.value = clubs.find((item) => item.id === p.clubId) ?? null
    history.value = seasons
    clubNames.value = new Map(clubs.map((item) => [item.id, item.name]))
    competitionNames.value = new Map(competitions.map((item) => [item.id, item.name]))
  } catch (e) {
    console.error(e)
  } finally {
    loading.value = false
  }
})
</script>
