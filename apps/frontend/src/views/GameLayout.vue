<template>
  <div class="min-h-screen bg-surface text-on-surface">
    <Sidebar
      v-if="!isMatchOnScreen"
      :unread-count="unreadCount"
      :manager-name="managerName"
      :mobile-open="mobileSidebarOpen"
      @close="mobileSidebarOpen = false"
      @back="goToSaves"
    />

    <TopHeader
      v-if="!isMatchOnScreen"
      :club="playerClub"
      :current-date="currentDate"
      :matchday="matchday"
      :competition-name="mainCompetitionName"
      :league-rank="leagueRank"
      :next-opponent-short="nextOpponentShort"
      :unread-count="unreadCount"
      :advancing="isBusy || isSavingResult"
      :skipping="calendarStore.isSkipping"
      :can-skip="canSkip"
      :can-play-at-once="canPlayAtOnce"
      :has-live-match="Boolean(ongoingMatch) && !isSavingResult"
      :has-pending-match="calendarStore.pendingWeekMatches.length > 0"
      @search="openSearch"
      @toggle-sidebar="mobileSidebarOpen = !mobileSidebarOpen"
      @advance="advanceWeek"
      @skip="passTime(calendarStore.advanceToNextMatch)"
      @stop="calendarStore.stopAdvancing"
      @instant-result="passTime(calendarStore.advanceWeek, true)"
    />

    <div
      v-if="isBusy"
      class="fixed top-16 inset-x-0 lg:left-64 z-30 h-1 overflow-hidden bg-surface-container-highest"
      role="progressbar"
      :aria-label="t('topHeader.simulating')"
    >
      <div class="week-progress h-full w-1/3 bg-primary"></div>
    </div>

    <!-- What the manager changed while the week runs would be lost when it is saved -->
    <main :class="isMatchOnScreen ? '' : 'lg:pl-64 pt-16 min-h-screen'" :inert="isBusy">
      <div :class="isMatchOnScreen ? '' : 'max-w-[1600px] mx-auto p-4 lg:p-6'">
        <OfferDeadlineBanner v-if="!isMatchOnScreen" @open="openIncomingOffers" />
        <RouterView v-slot="{ Component }">
          <transition name="fade" mode="out-in">
            <component :is="Component" />
          </transition>
        </RouterView>
      </div>
    </main>

    <GlobalSearch v-if="isSearching" @close="isSearching = false" />
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, onUnmounted, ref, watch } from 'vue'
import { onBeforeRouteLeave, RouterView, useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useSaveStore } from '@/stores/useSaveStore'
import { useCalendarStore } from '@/stores/useCalendarStore'
import { useLiveMatchStore } from '@/stores/useLiveMatchStore'
import { useGuideStore } from '@/stores/useGuideStore'
import { useTransferStore } from '@/stores/useTransferStore'
import { useUnreadCount } from '@/composables/useUnreadCount'
import clubsRepo from '@/db/repositories/clubsRepo'
import competitionsRepo from '@/db/repositories/competitionsRepo'
import matchesRepo from '@/db/repositories/matchesRepo'
import { calculateStandings } from '@eleven/simulation-engine'
import GlobalSearch from '@/components/app/GlobalSearch.vue'
import OfferDeadlineBanner from '@/components/app/OfferDeadlineBanner.vue'
import Sidebar from '@/components/app/Sidebar.vue'
import TopHeader from '@/components/app/TopHeader.vue'
import { errorText } from '@/utils/gameText'

const router = useRouter()
const route = useRoute()
const saveStore = useSaveStore()
const calendarStore = useCalendarStore()
const liveMatch = useLiveMatchStore()
const transferStore = useTransferStore()
const guide = useGuideStore()
const { t } = useI18n()

const mobileSidebarOpen = ref(false)
const unreadCount = useUnreadCount(() => saveStore.currentSave?.playerClubId)
const mainCompetitionName = ref('')
const leagueRank = ref<number | null>(null)
const nextOpponentShort = ref('')

const playerClub = computed(() => saveStore.playerClub)
const currentDate = computed(() => saveStore.currentSave?.currentDate)
const managerName = computed(() => saveStore.currentSave?.name || t('sidebar.manager'))

const ongoingMatch = computed(() =>
  calendarStore.upcomingMatches.find((match) => match.status === 'live'),
)

/** The final whistle was blown, but the result is still being written to the save. */
const isSavingResult = computed(
  () =>
    Boolean(ongoingMatch.value) &&
    liveMatch.finished &&
    !liveMatch.error &&
    liveMatch.activeMatchId === ongoingMatch.value?.id,
)

/** While the ball rolls, the match has the whole screen. */
const isMatchOnScreen = computed(
  () => route.name === 'match' && (liveMatch.isPreparing || liveMatch.isOnScreen),
)

const isBusy = computed(() => calendarStore.isAdvancing || calendarStore.isSkipping)
const canSkip = computed(
  () =>
    route.name !== 'match' &&
    !ongoingMatch.value &&
    !saveStore.currentSave?.manager?.dismissal &&
    calendarStore.isMatchFarAway,
)

const canPlayAtOnce = computed(
  () =>
    !ongoingMatch.value &&
    !saveStore.currentSave?.manager?.dismissal &&
    (!calendarStore.isMatchFarAway || calendarStore.pendingWeekMatches.length > 0),
)

const matchday = computed(
  () =>
    calendarStore.upcomingMatches.find(
      (match) =>
        match.homeClubId === saveStore.currentSave?.playerClubId ||
        match.awayClubId === saveStore.currentSave?.playerClubId,
    )?.round ??
    1,
)

async function loadHeaderMeta() {
  const clubId = saveStore.currentSave?.playerClubId
  if (!clubId) return

  const [clubs, competitions, matches] = await Promise.all([
    clubsRepo.getAll(),
    competitionsRepo.getCurrentSeason(),
    matchesRepo.getByClubId(clubId),
    transferStore.loadObligations(clubId),
  ])

  const clubMap = new Map(clubs.map((c) => [c.id, c]))

  const nextMatch = matches
    .filter((m) => m.status === 'scheduled')
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())[0]

  if (nextMatch) {
    const oppId = nextMatch.homeClubId === clubId ? nextMatch.awayClubId : nextMatch.homeClubId
    const opp = clubMap.get(oppId)
    nextOpponentShort.value = opp?.shortName || opp?.name || ''
  } else {
    nextOpponentShort.value = ''
  }

  const mainLeague = competitions.find(
    (c) => c.type === 'league' && c.clubIds?.includes(clubId),
  ) ?? competitions[0]

  if (mainLeague) {
    mainCompetitionName.value = mainLeague.name
    const compMatches = await matchesRepo.getByCompetitionId(mainLeague.id)
    const standings = calculateStandings(
      compMatches,
      mainLeague.clubIds,
      mainLeague.rules?.pointsForWin ?? 3,
    )
    const idx = standings.findIndex((row) => row.clubId === clubId)
    leagueRank.value = idx >= 0 ? idx + 1 : null
  }
}

const isSearching = ref(false)
/** Another screen could not be used while a week is being played. */
function openSearch() {
  if (!isBusy.value) isSearching.value = true
}
function onShortcut(event: KeyboardEvent) {
  // By the place of the key, since Alt changes the letter in some keyboards
  if (!event.altKey || !(event.ctrlKey || event.metaKey) || event.code !== 'KeyF') return
  event.preventDefault()
  openSearch()
}
onMounted(() => window.addEventListener('keydown', onShortcut))
onBeforeUnmount(() => window.removeEventListener('keydown', onShortcut))

onMounted(() => {
  void calendarStore.loadMatches()
  void loadHeaderMeta()
})

watch([() => saveStore.currentSave?.currentDate, () => calendarStore.upcomingMatches], () => {
  void loadHeaderMeta()
})

watch(() => route.name, (name) => guide.complete(String(name)), { immediate: true })

function goToSaves() {
  if (isBusy.value) return
  router.push({ name: 'saves' })
}

// However the manager leaves the career, its database is closed after the last thing is saved
onBeforeRouteLeave(async () => {
  if (isBusy.value) return false
  if (liveMatch.finished) await liveMatch.savedMatch()
  return true
})
onUnmounted(() => saveStore.closeCareer())

const openOffers = () => router.push({ name: 'history', query: { tab: 'jobs' } })

const openIncomingOffers = () => router.push({ name: 'transfers', query: { tab: 'incoming' } })

/** Lets the time pass and takes the manager to what stopped it. */
async function passTime(advance: () => Promise<string | null>, onlyResult = false) {
  try {
    const seasons = saveStore.currentSave?.seasons.length
    const liveMatchId = await advance()
    guide.complete('advance')
    if (saveStore.currentSave?.manager?.dismissal) await openOffers()
    else if (saveStore.currentSave?.seasons.length !== seasons) await router.push({ name: 'history', query: { tab: 'career' } })
    if (calendarStore.offersToAnswer.length > 0) {
      await transferStore.loadTransferData(saveStore.currentSave?.playerClubId ?? '')
      await openIncomingOffers()
    }
    if (liveMatchId) {
      liveMatch.prepareMatch(onlyResult)
      await router.push({ name: 'match', params: { id: liveMatchId } })
    }
  } catch (error) {
    window.alert(t('topHeader.advanceError', { message: errorText(error) }))
  }
}

async function advanceWeek() {
  try {
    if (route.name === 'match') {
      if (liveMatch.isPreparing) return
      if (liveMatch.activeMatchId !== route.params.id) {
        await router.push({ name: 'inbox' })
        return
      }
      if (!liveMatch.finished) {
        liveMatch.finishImmediately()
        return
      }
      if (!liveMatch.pressResolved) {
        window.alert(t('match.alerts.pressRequiredToFinish'))
        return
      }
      await liveMatch.savedMatch() // The inbox shows the report of the match
      await router.push({ name: 'inbox' })
      return
    }

    if (isSavingResult.value) return
    if (ongoingMatch.value) {
      await router.push({ name: 'match', params: { id: ongoingMatch.value.id } })
      return
    }

    if (saveStore.currentSave?.manager?.dismissal) {
      await openOffers()
      return
    }
    await passTime(calendarStore.advanceWeek)
  } catch (error) {
    const message = errorText(error)
    window.alert(t('topHeader.advanceError', { message }))
  }
}
</script>

<style scoped>
.week-progress {
  animation: week-progress 1.2s ease-in-out infinite;
}
@keyframes week-progress {
  from {
    transform: translateX(-100%);
  }
  to {
    transform: translateX(300%);
  }
}
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.14s ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
