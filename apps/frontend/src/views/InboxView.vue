<template>
  <div class="space-y-6">
    <!-- Hero Match Banner + Pre-Match Briefing -->
    <NextMatchHero
      :match="nextMatch"
      :home-club="homeClub"
      :away-club="awayClub"
      :player-club-id="playerClubId"
      :competition-name="nextCompetitionName"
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
    <div
      v-if="activeMessage"
      class="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
      @click.self="activeMessage = null"
    >
      <div
        class="w-full max-w-xl bg-surface-container-lowest border border-outline-variant/25 rounded-2xl p-6 shadow-2xl space-y-4"
      >
        <header class="flex items-center justify-between gap-3">
          <div class="flex items-center gap-2">
            <span class="px-2.5 py-0.5 rounded bg-primary/15 text-primary font-label-xs text-[11px] font-bold uppercase">
              {{ categoryLabel(activeMessage.category) }}
            </span>
            <span class="font-data-mono text-xs text-outline">
              {{ formatDate(activeMessage.date) }}
            </span>
          </div>
          <button
            type="button"
            class="w-8 h-8 rounded-lg bg-surface-container-high hover:bg-surface-bright text-on-surface-variant hover:text-on-surface flex items-center justify-center cursor-pointer"
            aria-label="Fechar"
            @click="activeMessage = null"
          >
            <span class="material-symbols-outlined text-[18px]">close</span>
          </button>
        </header>

        <div>
          <h2 class="font-headline-md text-xl text-on-surface leading-snug">
            {{ activeMessage.title }}
          </h2>
          <p class="font-body-sm text-sm text-on-surface-variant mt-1">
            {{ activeMessage.subtitle }}
          </p>
        </div>

        <div
          v-if="activeMessage.body"
          class="p-4 rounded-xl bg-surface-container-low text-sm text-on-surface leading-relaxed"
        >
          {{ activeMessage.body }}
        </div>

        <!-- Dilemas / Coletivas Interativas -->
        <div
          v-if="activeMessage.options && activeMessage.options.length > 0"
          class="space-y-3 pt-2 border-t border-outline-variant/15"
        >
          <h4 class="font-label-xs text-xs uppercase tracking-wider text-secondary font-bold">
            {{ activeMessage.selectedOptionId ? '✓ Resposta Registrada' : 'Escolha sua resposta:' }}
          </h4>

          <div v-if="!activeMessage.selectedOptionId" class="space-y-2">
            <button
              v-for="opt in activeMessage.options"
              :key="opt.id"
              type="button"
              class="w-full text-left p-3 rounded-xl bg-surface-container hover:bg-surface-container-high border border-outline-variant/20 hover:border-primary/40 text-sm text-on-surface transition-all cursor-pointer"
              @click="handleSelectOption(activeMessage, opt)"
            >
              {{ opt.label }}
            </button>
          </div>
          <div
            v-else
            class="p-3.5 rounded-xl bg-primary/10 border border-primary/25 space-y-1"
          >
            <p class="font-headline-sm text-sm text-primary">
              {{ selectedOption(activeMessage)?.label }}
            </p>
            <p class="font-body-sm text-xs text-on-surface-variant">
              {{ selectedOption(activeMessage)?.responseMessage }}
            </p>
          </div>
        </div>

        <footer class="pt-3 border-t border-outline-variant/15 flex items-center justify-end gap-2.5">
          <button
            v-if="activeMessage.actionRoute"
            type="button"
            class="px-4 py-2 rounded-lg bg-secondary text-on-secondary font-label-md text-xs font-bold hover:opacity-90 transition-opacity cursor-pointer"
            @click="navigateAction(activeMessage.actionRoute)"
          >
            Acessar página relacionada
          </button>
          <button
            type="button"
            class="px-4 py-2 rounded-lg bg-surface-container-high hover:bg-surface-bright text-on-surface font-label-md text-xs font-semibold transition-colors cursor-pointer"
            @click="activeMessage = null"
          >
            Fechar
          </button>
        </footer>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { useSaveStore } from '@/stores/useSaveStore'
import { useTacticsStore } from '@/stores/useTacticsStore'
import matchesRepo from '@/db/repositories/matchesRepo'
import clubsRepo from '@/db/repositories/clubsRepo'
import competitionsRepo from '@/db/repositories/competitionsRepo'
import inboxRepo from '@/db/repositories/inboxRepo'
import playersRepo from '@/db/repositories/playersRepo'
import { calculateStandings } from '@eleven/simulation-engine'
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
import NextMatchHero from '@/components/dashboard/NextMatchHero.vue'
import TacticalOverviewCard from '@/components/dashboard/TacticalOverviewCard.vue'
import UrgentMessagesCard from '@/components/dashboard/UrgentMessagesCard.vue'
import SquadReadinessCard from '@/components/dashboard/SquadReadinessCard.vue'
import MiniStandingsCard from '@/components/dashboard/MiniStandingsCard.vue'

const { d } = useI18n()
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
  formation: '4-3-3',
  style: 'balanced',
  instructions: [],
  lineup: [],
  substitutes: [],
}

const activeTactics = computed<TacticalSetup>(() => tacticsStore.currentSetup ?? DEFAULT_TACTICS)

const CATEGORY_LABELS: Record<InboxCategory, string> = {
  match: 'JOGO',
  transfer: 'MERCADO',
  scout: 'SCOUT',
  medical: 'DM',
  youth: 'BASE',
  competition: 'COMPETIÇÃO',
  fifa: 'FIFA',
  finance: 'FINANÇAS',
  press: 'IMPRENSA',
  locker_room: 'VESTIÁRIO',
}

function categoryLabel(category: InboxCategory): string {
  return CATEGORY_LABELS[category] ?? category.toUpperCase()
}

const homeClub = computed(() => {
  const id = nextMatch.value?.homeClubId
  return id ? (clubMap.value[id] ?? null) : null
})

const awayClub = computed(() => {
  const id = nextMatch.value?.awayClubId
  return id ? (clubMap.value[id] ?? null) : null
})

const nextCompetitionName = computed(() => {
  const compId = nextMatch.value?.competitionId
  return (compId ? competitionMap.value[compId]?.name : undefined) ?? ''
})

function standingForClub(clubId: string | undefined) {
  if (!clubId) return null
  const idx = standings.value.findIndex((s) => s.clubId === clubId)
  if (idx < 0) return null
  return { rank: idx + 1, points: standings.value[idx].points }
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

function formatDate(iso: string): string {
  try {
    return d(new Date(iso), 'short')
  } catch {
    return iso.slice(0, 10)
  }
}

function selectedOption(msg: InboxMessage): InboxOption | undefined {
  return msg.options?.find((opt) => opt.id === msg.selectedOptionId)
}

async function openMessage(msg: InboxMessage): Promise<void> {
  if (!msg.read) {
    await inboxRepo.markAsRead(msg.id)
    msg.read = true
  }
  activeMessage.value = msg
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

async function loadInboxData() {
  const clubId = playerClubId.value
  const [clubMatches, allClubs, allComps, clubInbox, clubSquad] = await Promise.all([
    clubId ? matchesRepo.getByClubId(clubId) : Promise.resolve([]),
    clubsRepo.getAll(),
    competitionsRepo.getAll(),
    clubId ? inboxRepo.getByClubId(clubId) : Promise.resolve([]),
    clubId ? playersRepo.getByClubId(clubId) : Promise.resolve([]),
  ])

  if (clubId) {
    await tacticsStore.loadTactics(clubId)
  }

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
    allComps[0]

  if (mainLeague) {
    mainCompetitionName.value = mainLeague.name
    const compMatches = await matchesRepo.getByCompetitionId(mainLeague.id)
    standings.value = calculateStandings(mainLeague.id, mainLeague.clubIds, compMatches)
  } else {
    mainCompetitionName.value = ''
    standings.value = []
  }
}

onMounted(loadInboxData)
watch(() => saveStore.currentSave?.currentDate, loadInboxData)
</script>
