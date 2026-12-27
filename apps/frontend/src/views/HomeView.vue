<template>
  <div class="space-y-6">
    <!-- Hero Match Banner + Pre-Match Briefing -->
    <NextMatchHero
      :match="nextMatch"
      :home-club="homeClub"
      :away-club="awayClub"
      :player-club-id="playerClubId"
      :competition-name="nextCompetitionName"
      :round-label="nextCupPhase"
      :home-rank="homeStanding?.rank ?? null"
      :home-points="homeStanding?.points ?? null"
      :away-rank="awayStanding?.rank ?? null"
      :away-points="awayStanding?.points ?? null"
      :home-form="homeForm"
      :away-form="awayForm"
      :press-message="pressMessage"
      :current-date="<string>saveStore.currentSave?.currentDate"
      @open-press="openMessage"
    />

    <!-- Main 12-Col Tactical & Operations Grid -->
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <!-- Left Column (7 cols): Active Tactics + Urgent Messages -->
      <div class="lg:col-span-7 space-y-6">
        <TacticalOverviewCard
          :tactics="activeTactics"
          :is-ready="tacticsReady"
          :squad="squad"
          @change-formation="handleFormationChange"
        />

        <UrgentMessagesCard
          v-model:selected-category="selectedCategory"
          :messages="filteredMessages"
          :unread-count="unreadCount"
          @open="openMessage"
          @mark-all-read="markAllRead"
        />
      </div>

      <!-- Right Column (5 cols): Squad Readiness + Mini Standings -->
      <div class="lg:col-span-5 space-y-6">
        <SquadReadinessCard :squad="squad" />

        <MiniStandingsCard
          :standings="standings"
          :club-map="clubMap"
          :player-club-id="playerClubId"
          :competition-name="mainCompetitionName"
        />
      </div>
    </div>

    <!-- Modal de Leitura / Dilema Interativo -->
    <InteractiveDilemmaModal
      :message="activeMessage"
      @close="activeMessage = null"
      @navigate="navigateAction"
      @select-option="handleSelectOption"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useSaveStore } from '@/stores/useSaveStore'
import { useTacticsStore } from '@/stores/useTacticsStore'
import matchesRepo from '@/db/repositories/matchesRepo'
import clubsRepo from '@/db/repositories/clubsRepo'
import competitionsRepo from '@/db/repositories/competitionsRepo'
import inboxRepo from '@/db/repositories/inboxRepo'
import playersRepo from '@/db/repositories/playersRepo'
import { DEFAULT_FORMATION, calculateStandings } from '@eleven/simulation-engine'
import type {
  Club,
  Competition,
  InboxCategory,
  InboxMessage,
  InboxOption,
  Match,
  Player,
  Standing,
  TacticalSetup,
} from '@eleven/shared-types'
import { cupPhaseLabel } from '@/utils/gameText'
import NextMatchHero from '@/components/dashboard/NextMatchHero.vue'
import TacticalOverviewCard from '@/components/dashboard/TacticalOverviewCard.vue'
import UrgentMessagesCard from '@/components/dashboard/UrgentMessagesCard.vue'
import SquadReadinessCard from '@/components/dashboard/SquadReadinessCard.vue'
import MiniStandingsCard from '@/components/dashboard/MiniStandingsCard.vue'
import InteractiveDilemmaModal from '@/components/dashboard/InteractiveDilemmaModal.vue'

const { t } = useI18n()
const router = useRouter()
const saveStore = useSaveStore()
const tacticsStore = useTacticsStore()

const nextMatch = ref<Match | null>(null)
const clubMap = ref<Record<string, Club>>({})
const competitionMap = ref<Record<string, Competition>>({})
const messages = ref<InboxMessage[]>([])
const squad = ref<Player[]>([])
const standings = ref<Standing[]>([])
const clubMatchesMap = ref<Record<string, Match[]>>({})
const mainCompetitionName = ref('')
const selectedCategory = ref<'all' | InboxCategory>('all')
const activeMessage = ref<InboxMessage | null>(null)

const playerClubId = computed(() => saveStore.currentSave?.playerClubId ?? null)

const DEFAULT_TACTICS: TacticalSetup = {
  formation: DEFAULT_FORMATION,
  style: 'balanced',
  instructions: [],
  lineup: [],
  substitutes: [],
}

/** A formation picked before the saved one is loaded would be lost. */
const tacticsReady = ref(false)
const activeTactics = computed<TacticalSetup>(() => tacticsStore.currentSetup ?? DEFAULT_TACTICS)

const homeClub = computed(() => {
  const id = nextMatch.value?.homeClubId
  return id ? (clubMap.value[id] ?? null) : null
})

const awayClub = computed(() => {
  const id = nextMatch.value?.awayClubId
  return id ? (clubMap.value[id] ?? null) : null
})

const nextCupPhase = computed(() => {
  const match = nextMatch.value
  const cup = match ? competitionMap.value[match.competitionId] : undefined
  return match && cup?.type === 'cup'
    ? cupPhaseLabel(cup, match.round, match.matchday)
    : ''
})
const nextCompetitionName = computed(() => {
  const compId = nextMatch.value?.competitionId
  return (compId ? competitionMap.value[compId]?.name : undefined) ?? ''
})

function standingForClub(clubId: string | undefined) {
  if (!clubId) return null
  const idx = standings.value.findIndex((s) => s.clubId === clubId)
  const standing = standings.value[idx]
  return standing ? { rank: idx + 1, points: standing.points } : null
}

const homeStanding = computed(() => standingForClub(homeClub.value?.id))
const awayStanding = computed(() => standingForClub(awayClub.value?.id))

function recentForm(clubId: string | undefined): Array<'V' | 'E' | 'D'> {
  if (!clubId) return []

  const clubMatches = clubMatchesMap.value[clubId] ?? []

  return clubMatches
    .filter(
      (m) =>
        m.status === 'simulated' &&
        (m.homeClubId === clubId || m.awayClubId === clubId) &&
        m.result,
    )
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 5)
    .reverse()
    .map((m) => {
      const isHome = m.homeClubId === clubId
      const gf = Number(isHome ? m.result?.homeGoals : m.result?.awayGoals)
      const ga = Number(isHome ? m.result?.awayGoals : m.result?.homeGoals)
      if (gf > ga) return 'V'
      if (gf === ga) return 'E'
      return 'D'
    })
}

const homeForm = computed(() => recentForm(homeClub.value?.id))
const awayForm = computed(() => recentForm(awayClub.value?.id))

const pressMessage = computed(
  () =>
    messages.value.find((m) => m.category === 'press' && !m.read) ??
    messages.value.find((m) => m.category === 'press') ??
    messages.value.find((m) => m.options && m.options.length > 0 && !m.selectedOptionId) ??
    null,
)

const unreadCount = computed(() => messages.value.filter((m) => !m.read).length)
const filteredMessages = computed(() => {
  if (selectedCategory.value === 'all') return messages.value
  return messages.value.filter((m) => m.category === selectedCategory.value)
})

function openMessage(msg: InboxMessage): void {
  router.push({ name: 'inbox', query: { messageId: msg.id } })
}

async function navigateAction(route: string): Promise<void> {
  activeMessage.value = null
  await router.push(route)
}

async function handleSelectOption(msg: InboxMessage, opt: InboxOption): Promise<void> {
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

async function markAllRead(): Promise<void> {
  if (!playerClubId.value) return
  await inboxRepo.markAllAsRead(playerClubId.value)
  messages.value = messages.value.map((m) => ({ ...m, read: true }))
}

function handleFormationChange(formation: TacticalSetup['formation']) {
  tacticsStore.setFormation(formation)
  if (playerClubId.value) {
    tacticsStore.saveSetup(playerClubId.value)
  }
}

async function loadDashboardData() {
  const clubId = playerClubId.value
  tacticsReady.value = false
  const [clubMatches, allClubs, allComps, clubInbox, clubSquad] = await Promise.all([
    clubId ? matchesRepo.getByClubId(clubId) : Promise.resolve([]),
    clubsRepo.getAll(),
    competitionsRepo.getCurrentSeason(),
    clubId ? inboxRepo.getByClubId(clubId) : Promise.resolve([]),
    clubId ? playersRepo.getByClubId(clubId) : Promise.resolve([]),
  ])

  if (clubId) {
    await tacticsStore.loadTactics(clubId)
  }
  tacticsReady.value = true

  const sorted = clubMatches
    .filter((match) => match.status === 'scheduled')
    .sort((a: Match, b: Match) => new Date(a.date).getTime() - new Date(b.date).getTime())
  nextMatch.value = sorted[0] ?? null

  const loadedMatchesMap: Record<string, Match[]> = {}
  if (clubId) loadedMatchesMap[clubId] = clubMatches
  if (nextMatch.value) {
    const { homeClubId, awayClubId } = nextMatch.value
    const [homeMatches, awayMatches] = await Promise.all([
      homeClubId === clubId ? Promise.resolve(clubMatches) : matchesRepo.getByClubId(homeClubId),
      awayClubId === clubId ? Promise.resolve(clubMatches) : matchesRepo.getByClubId(awayClubId),
    ])
    loadedMatchesMap[homeClubId] = homeMatches
    loadedMatchesMap[awayClubId] = awayMatches
  }
  clubMatchesMap.value = loadedMatchesMap

  const map: Record<string, Club> = {}
  for (const c of allClubs) map[c.id] = c
  clubMap.value = map

  const compMap: Record<string, Competition> = {}
  for (const c of allComps) compMap[c.id] = c
  competitionMap.value = compMap

  messages.value = clubInbox
  squad.value = clubSquad

  const mainLeague =
    allComps.find((c) => c.type === 'league' && clubId && c.clubIds?.includes(clubId)) ??
    allComps.find((c) => c.type === 'league') ??
    allComps[0]

  if (mainLeague) {
    mainCompetitionName.value = mainLeague.name
    const compMatches = await matchesRepo.getByCompetitionId(mainLeague.id)
    standings.value = calculateStandings(
      compMatches,
      mainLeague.clubIds,
      mainLeague.rules?.pointsForWin ?? 3,
    )
  } else {
    mainCompetitionName.value = ''
    standings.value = []
  }
}

onMounted(loadDashboardData)
watch(() => saveStore.currentSave?.currentDate, loadDashboardData)
</script>
