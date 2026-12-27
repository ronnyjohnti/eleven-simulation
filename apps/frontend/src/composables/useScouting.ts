import { computed, onMounted, ref } from 'vue'
import type { Club, Player } from '@eleven/shared-types'
import { calculateAbility, suggestSignings } from '@eleven/simulation-engine'
import { useClubFinances } from '@/composables/useClubFinances'
import { useTransferBudget } from '@/composables/useTransferBudget'
import { useSaveStore } from '@/stores/useSaveStore'
import { useScoutStore } from '@/stores/useScoutStore'
import { useStaffStore } from '@/stores/useStaffStore'
import { useTransferStore } from '@/stores/useTransferStore'
import { errorText } from '@/utils/gameText'
import { primaryPosition } from '@/utils/playerPositions'

const SUGGESTIONS = 12

/** Everything the scouts' screen shows about the market, and what can be asked of the scouts. */
export function useScouting() {
  const scoutStore = useScoutStore()
  const staffStore = useStaffStore()
  const saveStore = useSaveStore()
  const transferStore = useTransferStore()
  const { currentYear: budget } = useTransferBudget()
  const { loading, club, clubs, clubId, date, squad, allPlayers } = useClubFinances()

  const isReady = ref(false)
  const busy = ref(false)
  const error = ref('')

  const clubsById = computed(() => new Map<string, Club>(clubs.value.map((item) => [item.id, item])))
  const market = computed(() =>
    allPlayers.value
      .filter((player) => player.clubId !== clubId.value && !player.retired)
      .sort((a, b) => b.value - a.value),
  )
  const reported = computed(() => new Set(scoutStore.reports.map(({ playerId }) => playerId)))

  /** The scouts change their minds from one month to the next. */
  const suggestions = computed(() => {
    if (!club.value) return []
    return suggestSignings({
      club: club.value,
      clubs: clubs.value,
      players: allPlayers.value,
      budget: budget.value?.available ?? 0,
      judgingAbility: staffStore.effects.judgingAbility,
      key: `${saveStore.currentSave?.id}:${date.value.slice(0, 7)}`,
      count: SUGGESTIONS,
    }).map(({ player }) => player)
  })

  const bestByPosition = computed(() => {
    const best = new Map<string, number>()
    for (const player of squad.value) {
      const position = primaryPosition(player)
      best.set(position, Math.max(best.get(position) ?? 0, calculateAbility(player)))
    }
    return best
  })

  async function run(action: () => Promise<unknown>) {
    busy.value = true
    error.value = ''
    try {
      await action()
    } catch (cause) {
      error.value = errorText(cause)
    } finally {
      busy.value = false
    }
  }

  const observe = (player: Player) => run(() => scoutStore.requestReport(player))
  const removeReport = (id: string) => run(() => scoutStore.removeReport(id))
  const toggleWatch = (playerId: string) =>
    run(() =>
      transferStore.isWatchlisted(playerId)
        ? transferStore.removeFromWatchlist(clubId.value, playerId)
        : transferStore.addToWatchlist(clubId.value, playerId, date.value),
    )

  onMounted(async () => {
    await run(() =>
      Promise.all([scoutStore.loadReports(), transferStore.loadTransferData(clubId.value)]),
    )
    isReady.value = true
  })

  return {
    loading: computed(() => loading.value || !isReady.value),
    busy,
    error,
    club,
    clubs,
    clubId,
    clubsById,
    date,
    budget,
    market,
    reported,
    suggestions,
    bestByPosition,
    observe,
    removeReport,
    toggleWatch,
  }
}
