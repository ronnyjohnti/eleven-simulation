import { DEFAULT_FORMATION, isForeigner, LocalizedError, localized } from '@eleven/simulation-engine'
import { computed, onScopeDispose, ref } from 'vue'
import { useScreenState } from './useScreenState'
import { useI18n } from 'vue-i18n'
import { useSaveStore } from '@/stores/useSaveStore'
import { useTacticsStore } from '@/stores/useTacticsStore'
import {
  GOALKEEPER_ZONE_SLOT,
  TACTICAL_ZONE_COUNT,
  TACTICAL_ZONE_LAYOUT_VERSION,
} from '@eleven/shared-types'
import type { Formation, LineupEntry, Player, PositionCode } from '@eleven/shared-types'
import { useNextMatchDiscipline } from '@/composables/useNextMatchDiscipline'
import playersRepo from '@/db/repositories/playersRepo'
import type { PitchPlayer, PitchZone } from '@/components/app/FootballPitch.vue'
import type { TacticsContextMenu } from '@/components/tactics/TacticsContextMenus.vue'
import { positionRank } from '@/utils/playerPositions'
import {
  assignPlayerToEntry,
  FIELD_ZONES,
  TACTICAL_FORMATIONS,
  buildAutoPickSetup,
  buildFormationSetup,
  ensureGoalkeeperInLineupData,
  isGoalkeeper,
  migrateFieldZoneSetupData,
  migrateLegacySetupData,
  normalizeCurrentSetupData,
  overallRating,
  primaryPositionCode,
} from '@/utils/tacticsZones'
import { errorText } from '@/utils/gameText'

export type RosterSortKey =
  | 'name'
  | 'position'
  | 'age'
  | 'overall'
  | 'fitness'
  | 'morale'
  | 'passing'
  | 'defending'

const HOVER_DELAY_MS = 400

export function useTacticsLineup() {
  const { t } = useI18n()
  const saveStore = useSaveStore()
  const tacticsStore = useTacticsStore()
  const { isUnavailable, nextForeignerRule } = useNextMatchDiscipline()

  const players = ref<Player[]>([])
  const selectedPlayerId = ref('')
  const loading = ref(true)
  const statusMessage = ref('')
  const loadError = ref('')
  const positionMenu = ref<TacticsContextMenu | null>(null)
  const rosterSortKey = useScreenState<RosterSortKey>('tactics.sortKey', () => 'overall')
  const rosterSortDirection = useScreenState<'asc' | 'desc'>('tactics.sortDirection', () => 'desc')
  const inspectedPlayerState = ref<{
    playerId: string
    x: number
    y: number
    pinned: boolean
  } | null>(null)

  const currentFormation = computed(() => tacticsStore.currentSetup?.formation ?? DEFAULT_FORMATION)

  const lineupBySlot = computed(() => {
    const result = new Map<number, LineupEntry>()
    tacticsStore.currentSetup?.lineup.forEach((entry, index) => {
      result.set(entry.slot ?? index, entry)
    })
    return result
  })

  function lineupPosition(playerId: string): string | undefined {
    return tacticsStore.currentSetup?.lineup.find((entry) => entry.playerId === playerId)?.position
  }

  function isInLineup(playerId: string): boolean {
    return tacticsStore.currentSetup?.lineup.some((entry) => entry.playerId === playerId) ?? false
  }

  function slotPosition(slot: number): PositionCode {
    const definition = FIELD_ZONES[slot]
    const entry = lineupBySlot.value.get(slot)
    const stored = entry?.position ?? tacticsStore.currentSetup?.slotPositions?.[slot]
    return stored && definition?.positions.includes(stored as PositionCode)
      ? (stored as PositionCode)
      : (definition?.positions[0] ?? 'CM')
  }

  const positionMenuOptions = computed(() =>
    positionMenu.value?.type === 'position'
      ? (FIELD_ZONES[positionMenu.value.slot]?.positions ?? [])
      : [],
  )

  const playerMenuPositions = computed(() =>
    positionMenu.value?.type === 'player' && positionMenu.value.slot !== undefined
      ? (FIELD_ZONES[positionMenu.value.slot]?.positions ?? [])
      : [],
  )

  const pitchPlayers = computed<PitchPlayer[]>(() =>
    [...lineupBySlot.value].flatMap(([slotIndex, entry]) => {
      const zone = FIELD_ZONES[slotIndex]
      const player = players.value.find((candidate) => candidate.id === entry.playerId)
      if (!zone || !player) return []
      return [
        {
          id: player.id,
          slot: slotIndex,
          x: zone.x,
          y: zone.y,
          inicial: player.name
            .split(/\s+/)
            .map((part) => part[0])
            .slice(0, 2)
            .join('')
            .toUpperCase(),
          label: player.displayName || player.name.split(/\s+/)[0] || player.name,
          position: slotPosition(slotIndex),
          positionOptions: zone.positions,
          isGK: isGoalkeeper(player),
        },
      ]
    }),
  )

  const pitchZones = computed<PitchZone[]>(() =>
    FIELD_ZONES.map((zone, index) => {
      const entry = lineupBySlot.value.get(index)
      const player = players.value.find((candidate) => candidate.id === entry?.playerId)
      return {
        slot: index,
        x: zone.x,
        y: zone.y,
        position: slotPosition(index),
        ...(player ? { playerId: player.id, playerName: player.name } : {}),
        ...(player ? { playerRating: Math.round(overallRating(player)) } : {}),
        selected: player?.id === selectedPlayerId.value,
        ...(zone.isGoalkeeper ? { isGoalkeeper: true } : {}),
      }
    }),
  )

  const sortedRoster = computed(() => {
    const direction = rosterSortDirection.value === 'asc' ? 1 : -1
    const sortValue = (player: Player, key: RosterSortKey): string | number => {
      if (key === 'name') return player.name
      if (key === 'position')
        return positionRank(lineupPosition(player.id) ?? primaryPositionCode(player))
      if (key === 'age') return player.age
      if (key === 'overall') return overallRating(player)
      if (key === 'fitness') return player.fitness
      if (key === 'morale') return player.morale
      return player.attributes[key]
    }
    return [...players.value].sort((a, b) => {
      const aValue = sortValue(a, rosterSortKey.value)
      const bValue = sortValue(b, rosterSortKey.value)
      const compared =
        typeof aValue === 'number' && typeof bValue === 'number'
          ? aValue - bValue
          : String(aValue).localeCompare(String(bValue), 'pt-BR', { numeric: true })
      return compared * direction
    })
  })

  const sortedStarters = computed(() => sortedRoster.value.filter((player) => isInLineup(player.id)))

  const lineupPositionMap = computed(() => {
    const map: Record<string, PositionCode> = {}
    for (const entry of tacticsStore.currentSetup?.lineup ?? []) {
      if (entry.playerId) map[entry.playerId] = entry.position as PositionCode
    }
    return map
  })

  const avgLineupOverall = computed(() => {
    if (sortedStarters.value.length === 0) return 0
    const sum = sortedStarters.value.reduce((acc, p) => acc + overallRating(p), 0)
    return Math.round(sum / sortedStarters.value.length)
  })

  const avgLineupFitness = computed(() => {
    if (sortedStarters.value.length === 0) return 0
    const sum = sortedStarters.value.reduce((acc, p) => acc + (p.fitness ?? 100), 0)
    return Math.round(sum / sortedStarters.value.length)
  })

  const inspectedPlayer = computed(
    () =>
      (inspectedPlayerState.value
        ? players.value.find((player) => player.id === inspectedPlayerState.value?.playerId)
        : null) ?? null,
  )

  const inspectedOriginalPosition = computed(() =>
    inspectedPlayer.value ? (primaryPositionCode(inspectedPlayer.value) ?? '—') : '—',
  )

  const inspectedAssignedPosition = computed(() =>
    inspectedPlayer.value ? lineupPosition(inspectedPlayer.value.id) : undefined,
  )

  const inspectedPositionAffinity = computed(() => {
    const player = inspectedPlayer.value
    const position = inspectedAssignedPosition.value
    return player && position
      ? (player.positions.find((candidate) => candidate.code === position)?.familiarity ?? 0)
      : 0
  })

  const inspectedAttributes = computed(() => {
    if (!inspectedPlayer.value) return []
    const { attributes } = inspectedPlayer.value
    return [
      { key: 'finishing', label: t('tacticsView.attributes.finishing'), value: Math.round(attributes.finishing) },
      { key: 'passing', label: t('tacticsView.attributes.passing'), value: Math.round(attributes.passing) },
      { key: 'defending', label: t('tacticsView.attributes.defending'), value: Math.round(attributes.defending) },
      { key: 'speed', label: t('tacticsView.attributes.speed'), value: Math.round(attributes.speed) },
      { key: 'physical', label: t('tacticsView.attributes.physical'), value: Math.round(attributes.physical) },
      { key: 'technique', label: t('tacticsView.attributes.technique'), value: Math.round(attributes.technique) },
      { key: 'reflexes', label: t('tacticsView.attributes.reflexes'), value: Math.round(attributes.reflexes) },
    ]
  })

  /** The worst foreigners above the limit, whom the automatic lineup leaves out. */
  const surplusForeignerIds = computed(() => {
    const rule = nextForeignerRule.value
    if (!rule) return new Set<string>()
    const foreignPlayers = players.value
      .filter((player) => isForeigner(player, rule.countryCode) && !isUnavailable(player))
      .sort((a, b) => overallRating(b) * b.fitness - overallRating(a) * a.fitness)
    return new Set(foreignPlayers.slice(rule.limit).map(({ id }) => id))
  })

  /** Foreigners among who is chosen to play and the bench, against the limit of the next match. */
  const foreigners = computed(() => {
    const rule = nextForeignerRule.value
    const setup = tacticsStore.currentSetup
    if (!rule || !setup) return null
    const chosen = new Set([
      ...setup.lineup.map((entry) => entry.playerId ?? entry.player?.id),
      ...setup.substitutes.map((item) => (typeof item === 'string' ? item : item.id)),
    ])
    const count = players.value.filter(
      (player) => chosen.has(player.id) && isForeigner(player, rule.countryCode),
    ).length
    return { count, limit: rule.limit }
  })

  async function load(): Promise<void> {
    loading.value = true
    try {
      const clubId = saveStore.currentSave?.playerClubId
      if (!clubId) {
        loadError.value = t('tacticsView.selectClubError')
        return
      }
      players.value = await playersRepo.getByClubId(clubId)
      await tacticsStore.loadTactics(clubId)
      const setup = tacticsStore.currentSetup
      if (!setup) throw new Error('The tactical setup could not be loaded')

      if (setup.zoneLayoutVersion === TACTICAL_ZONE_LAYOUT_VERSION) {
        tacticsStore.updateLineup(normalizeCurrentSetupData(setup))
      } else if (setup.zoneLayoutVersion === 2) {
        tacticsStore.updateLineup(migrateFieldZoneSetupData(setup, players.value))
      } else {
        tacticsStore.updateLineup(migrateLegacySetupData(setup))
      }

      if (tacticsStore.currentSetup?.lineup.length === 0 && !tacticsStore.currentSetup.lineupCleared) {
        const setupFor = (isOut: (player: Player) => boolean) =>
          buildAutoPickSetup(tacticsStore.currentSetup!, players.value, currentFormation.value, isOut)
        // With every goalkeeper out, one of them still has to be chosen
        const defaultSetup = setupFor(isUnavailable) ?? setupFor(() => false)
        if (!defaultSetup) throw new LocalizedError(localized('tacticsView.gkRequired'))
        tacticsStore.updateLineup(defaultSetup)
      }

      if (tacticsStore.currentSetup && !tacticsStore.currentSetup.lineupCleared) {
        const gkLineup = ensureGoalkeeperInLineupData(tacticsStore.currentSetup, players.value)
        if (gkLineup) tacticsStore.updateLineup(gkLineup)
      }

      selectedPlayerId.value = tacticsStore.currentSetup?.lineup[0]?.playerId ?? ''
    } catch (error) {
      loadError.value = t('tacticsView.loadTacticsError', {
        error: errorText(error),
      })
    } finally {
      loading.value = false
    }
  }

  function autoPickSquad(): void {
    const setup = tacticsStore.currentSetup
    if (!setup) return
    const next = buildAutoPickSetup(
      setup,
      players.value,
      currentFormation.value,
      (player) => isUnavailable(player) || surplusForeignerIds.value.has(player.id),
    )
    if (!next) {
      statusMessage.value = t('tacticsView.gkRequired')
      return
    }
    tacticsStore.updateLineup(next)
    statusMessage.value = t('tacticsView.autoPickSuccess')
  }

  function setFormation(formation: Formation): void {
    const setup = tacticsStore.currentSetup
    if (!setup || setup.formation === formation) return
    if (setup.lineup.length === 0) {
      tacticsStore.updateLineup({ ...setup, formation, lineupCleared: true })
      statusMessage.value = ''
      return
    }
    const result = buildFormationSetup(setup, players.value, formation)
    if (!result) {
      statusMessage.value = t('tacticsView.gkKeep')
      return
    }
    tacticsStore.updateLineup(result.setup)
    if (!result.setup.lineup.some((entry) => entry.playerId === selectedPlayerId.value)) {
      selectedPlayerId.value = result.goalkeeperId
    }
    statusMessage.value = ''
  }

  function sortRoster(key: RosterSortKey): void {
    if (key === 'position' && rosterSortKey.value === key) {
      rosterSortDirection.value = 'asc'
      return
    }
    if (rosterSortKey.value === key) {
      rosterSortDirection.value = rosterSortDirection.value === 'asc' ? 'desc' : 'asc'
    } else {
      rosterSortKey.value = key
      rosterSortDirection.value = key === 'name' || key === 'position' ? 'asc' : 'desc'
    }
  }

  function closePositionMenu(): void {
    if (positionMenu.value) positionMenu.value = null
  }

  function clearSelection(): void {
    selectedPlayerId.value = ''
    closePositionMenu()
  }

  function clearLineup(): void {
    const setup = tacticsStore.currentSetup
    if (!setup) return
    tacticsStore.updateLineup({ ...setup, lineup: [], lineupCleared: true })
    selectedPlayerId.value = ''
    closePositionMenu()
    statusMessage.value = ''
  }

  function playerSlot(playerId: string): number | undefined {
    const entry = tacticsStore.currentSetup?.lineup.find(
      (candidate) => candidate.playerId === playerId,
    )
    if (!entry) return undefined
    return entry.slot ?? tacticsStore.currentSetup?.lineup.indexOf(entry)
  }

  function openPositionMenu(payload: { slot: number; x: number; y: number }): void {
    positionMenu.value = {
      type: 'position',
      slot: payload.slot,
      x: Math.max(8, Math.min(payload.x, window.innerWidth - 180)),
      y: Math.max(8, Math.min(payload.y, window.innerHeight - 150)),
    }
  }

  function openPlayerMenu(payload: { playerId: string; x: number; y: number }): void {
    const slot = playerSlot(payload.playerId)
    positionMenu.value = {
      type: 'player',
      playerId: payload.playerId,
      ...(slot !== undefined ? { slot } : {}),
      x: Math.max(8, Math.min(payload.x, window.innerWidth - 180)),
      y: Math.max(8, Math.min(payload.y, window.innerHeight - 100)),
    }
  }

  function chooseSlotPosition(slot: number, position: PositionCode): void {
    tacticsStore.setSlotPosition(slot, position)
    closePositionMenu()
    statusMessage.value = ''
  }

  function isGoalkeeperById(playerId: string): boolean {
    const player = players.value.find((candidate) => candidate.id === playerId)
    return Boolean(player && isGoalkeeper(player))
  }

  function removePlayerFromLineup(playerId: string): void {
    const setup = tacticsStore.currentSetup
    if (!setup || isGoalkeeperById(playerId)) return
    tacticsStore.updateLineup(setup.lineup.filter((entry) => entry.playerId !== playerId))
    if (selectedPlayerId.value === playerId) clearSelection()
    closePositionMenu()
    statusMessage.value = ''
  }

  function selectPlayer(playerId: string): void {
    if (selectedPlayerId.value === playerId) {
      clearSelection()
      return
    }
    const setup = tacticsStore.currentSetup
    const currentId = selectedPlayerId.value
    const currentIndex = setup?.lineup.findIndex((entry) => entry.playerId === currentId) ?? -1
    const targetIndex = setup?.lineup.findIndex((entry) => entry.playerId === playerId) ?? -1

    if (setup && currentId && currentIndex >= 0) {
      const currentPlayer = players.value.find((player) => player.id === currentId)
      const targetPlayer = players.value.find((player) => player.id === playerId)
      if (!currentPlayer || !targetPlayer) return
      if (isGoalkeeper(currentPlayer) !== isGoalkeeper(targetPlayer)) {
        statusMessage.value = t('tacticsView.gkExclusive')
        return
      }
      const lineup = setup.lineup.map((entry) => ({ ...entry }))
      if (targetIndex >= 0) {
        const currentEntry = lineup[currentIndex]
        const targetEntry = lineup[targetIndex]
        if (!currentEntry || !targetEntry) return
        lineup[currentIndex] = assignPlayerToEntry(currentEntry, playerId)
        lineup[targetIndex] = assignPlayerToEntry(targetEntry, currentId)
      } else {
        const currentEntry = lineup[currentIndex]
        if (!currentEntry) return
        lineup[currentIndex] = assignPlayerToEntry(currentEntry, playerId)
      }
      tacticsStore.updateLineup(lineup)
      statusMessage.value = ''
      clearSelection()
      return
    } else if (setup && currentId && targetIndex >= 0) {
      const selectedPlayer = players.value.find((player) => player.id === currentId)
      const targetPlayer = players.value.find((player) => player.id === playerId)
      const targetEntry = setup.lineup[targetIndex]
      if (!selectedPlayer || !targetPlayer || !targetEntry) return
      if (isGoalkeeper(selectedPlayer) !== isGoalkeeper(targetPlayer)) {
        statusMessage.value = t('tacticsView.gkExclusive')
        return
      }
      const lineup = setup.lineup.map((entry) => ({ ...entry }))
      lineup[targetIndex] = assignPlayerToEntry(targetEntry, currentId)
      tacticsStore.updateLineup(lineup)
      statusMessage.value = ''
      clearSelection()
      return
    }

    selectedPlayerId.value = playerId
    closePositionMenu()
  }

  function handlePlayerDrop(payload: { playerId: string; slot: number }): void {
    const setup = tacticsStore.currentSetup
    const droppedPlayer = players.value.find((player) => player.id === payload.playerId)
    if (
      !setup ||
      !Number.isInteger(payload.slot) ||
      payload.slot < 0 ||
      payload.slot >= TACTICAL_ZONE_COUNT ||
      !droppedPlayer
    ) {
      return
    }

    const targetSlot = payload.slot
    const droppedIsGoalkeeper = isGoalkeeper(droppedPlayer)
    if (droppedIsGoalkeeper !== (targetSlot === GOALKEEPER_ZONE_SLOT)) {
      statusMessage.value = droppedIsGoalkeeper
        ? t('tacticsView.gkOnlyInGkZone')
        : t('tacticsView.zoneGkOnly')
      return
    }

    const validPlayerIds = new Set(players.value.map((player) => player.id))
    const seenSlots = new Set<number>()
    const lineup: Array<LineupEntry & { playerId: string }> = []
    setup.lineup.forEach((entry, index) => {
      const slot = entry.slot ?? index
      if (
        !entry.playerId ||
        !validPlayerIds.has(entry.playerId) ||
        slot < 0 ||
        slot >= TACTICAL_ZONE_COUNT ||
        seenSlots.has(slot)
      ) {
        return
      }
      seenSlots.add(slot)
      lineup.push({ playerId: entry.playerId, position: slotPosition(slot), slot })
    })

    const sourceIndex = lineup.findIndex((entry) => entry.playerId === payload.playerId)
    const targetIndex = lineup.findIndex((entry) => entry.slot === targetSlot)

    if (sourceIndex < 0 && targetIndex < 0 && lineup.length >= 11) {
      statusMessage.value = t('tacticsView.lineupFull')
      return
    }

    if (sourceIndex >= 0 && sourceIndex === targetIndex) {
      selectedPlayerId.value = payload.playerId
      return
    } else if (sourceIndex >= 0) {
      const source = lineup[sourceIndex]
      if (!source) return
      if (targetIndex >= 0) {
        const target = lineup[targetIndex]
        if (!target) return
        lineup[targetIndex] = {
          playerId: source.playerId,
          position: slotPosition(targetSlot),
          slot: targetSlot,
        }
        lineup[sourceIndex] = {
          playerId: target.playerId,
          position: slotPosition(source.slot ?? sourceIndex),
          slot: source.slot ?? sourceIndex,
        }
      } else {
        lineup[sourceIndex] = {
          playerId: source.playerId,
          position: slotPosition(targetSlot),
          slot: targetSlot,
        }
      }
    } else {
      const newEntry = {
        playerId: payload.playerId,
        position: slotPosition(targetSlot),
        slot: targetSlot,
      }
      if (targetIndex >= 0) {
        if (lineup[targetIndex]) lineup[targetIndex] = newEntry
      } else {
        lineup.push(newEntry)
      }
    }

    tacticsStore.updateLineup(lineup)
    selectedPlayerId.value = ''
    closePositionMenu()
    statusMessage.value = ''
  }

  function handleZoneClick(slot: number): void {
    const currentId = selectedPlayerId.value
    if (!currentId) return
    handlePlayerDrop({ playerId: currentId, slot })
  }

  /** The mouse only passing over a player does not open his card. */
  let hoverTimer: ReturnType<typeof setTimeout> | undefined
  onScopeDispose(() => clearTimeout(hoverTimer))

  function handleHoverPlayer(payload: { playerId: string; x: number; y: number }): void {
    clearTimeout(hoverTimer)
    if (inspectedPlayerState.value?.pinned) return
    hoverTimer = setTimeout(() => {
      inspectedPlayerState.value = { ...payload, pinned: false }
    }, HOVER_DELAY_MS)
  }

  function handleLeavePlayer(): void {
    clearTimeout(hoverTimer)
    if (inspectedPlayerState.value && !inspectedPlayerState.value.pinned) {
      inspectedPlayerState.value = null
    }
  }

  function handleInspectPlayer(payload: { playerId: string; x: number; y: number }): void {
    clearTimeout(hoverTimer)
    if (
      inspectedPlayerState.value?.pinned &&
      inspectedPlayerState.value.playerId === payload.playerId
    ) {
      inspectedPlayerState.value = null
      return
    }
    inspectedPlayerState.value = { ...payload, pinned: true }
  }

  function handleBackgroundClick(): void {
    clearSelection()
    if (inspectedPlayerState.value?.pinned) {
      inspectedPlayerState.value = null
    }
  }

  function handleSave(): void {
    const clubId = saveStore.currentSave?.playerClubId
    try {
      if (!clubId) throw new LocalizedError(localized('tacticsView.selectClubError'))
      tacticsStore.saveSetup(clubId)
      statusMessage.value = t('tacticsView.savedSuccess')
    } catch (error) {
      statusMessage.value = t('tacticsView.savedError', {
        error: errorText(error),
      })
    }
  }

  return {
    tacticsStore,
    formations: TACTICAL_FORMATIONS,
    selectedPlayerId,
    loading,
    statusMessage,
    loadError,
    positionMenu,
    rosterSortKey,
    rosterSortDirection,
    inspectedPlayerState,
    currentFormation,
    lineupBySlot,
    positionMenuOptions,
    playerMenuPositions,
    pitchPlayers,
    pitchZones,
    sortedRoster,
    lineupPositionMap,
    avgLineupOverall,
    avgLineupFitness,
    inspectedPlayer,
    inspectedOriginalPosition,
    inspectedAssignedPosition,
    inspectedPositionAffinity,
    inspectedAttributes,
    load,
    overallRating,
    slotPosition,
    isGoalkeeperById,
    foreigners,
    autoPickSquad,
    setFormation,
    sortRoster,
    openPositionMenu,
    openPlayerMenu,
    chooseSlotPosition,
    clearLineup,
    selectPlayer,
    removePlayerFromLineup,
    handlePlayerDrop,
    handleZoneClick,
    handleHoverPlayer,
    handleLeavePlayer,
    handleInspectPlayer,
    handleBackgroundClick,
    handleSave,
  }
}
