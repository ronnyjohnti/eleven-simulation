<template>
  <div class="space-y-6" @click="handleBackgroundClick">
    <!-- Top Context Command Bar -->
    <TacticsCommandBar
      :formation="currentFormation"
      :formations="formations"
      :style-value="tacticsStore.currentSetup?.style ?? 'balanced'"
      :lineup-count="lineupBySlot.size"
      :avg-overall="avgLineupOverall"
      :avg-fitness="avgLineupFitness"
      :loading="loading"
      :status-message="statusMessage"
      @select-formation="setFormation"
      @select-style="(style) => tacticsStore.setStyle(style)"
      @auto-pick="autoPickSquad"
      @clear="clearLineup"
      @save="handleSave"
    />

    <div
      v-if="loadError"
      role="alert"
      class="p-4 rounded-xl bg-error/15 border border-error/30 text-error text-sm font-medium"
    >
      {{ loadError }}
    </div>

    <!-- Main Workspace: 2D Pitch (Left) + Sortable Player List (Right) -->
    <div class="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      <!-- Left (6 cols): Prancheta Tática Ativa -->
      <div class="xl:col-span-6 space-y-6">
        <section
          class="relative w-full rounded-2xl bg-surface-container-lowest p-4 lg:p-5 overflow-hidden shadow-xl border border-outline-variant/15"
        >
          <div
            class="absolute -top-32 -left-32 w-80 h-80 bg-primary/10 rounded-full blur-3xl pointer-events-none"
          />
          <div
            class="absolute -bottom-32 -right-32 w-80 h-80 bg-secondary/10 rounded-full blur-3xl pointer-events-none"
          />

          <!-- Interactive 2D FootballPitch -->
          <div class="relative z-10 flex justify-center py-2">
            <div class="w-full max-w-[520px] h-[640px] max-h-[calc(100dvh-220px)] flex justify-center">
              <FootballPitch
                class="board"
                orientation="vertical"
                interactive
                :players="pitchPlayers"
                :zones="pitchZones"
                :selected-player-id="selectedPlayerId"
                @drop-player="handlePlayerDrop"
                @select-player="selectPlayer"
                @select-zone="handleZoneClick"
                @hover-player="handleHoverPlayer"
                @leave-player="handleLeavePlayer"
                @open-position-menu="openPositionMenu"
                @open-player-menu="openPlayerMenu"
              />
            </div>
          </div>
        </section>
      </div>

      <!-- Right (6 cols): Sortable Player List + Tactical Instructions -->
      <div class="xl:col-span-6 space-y-6">
        <TacticsBenchDeck
          :players="sortedRoster"
          :selected-player-id="selectedPlayerId"
          :lineup-position-map="lineupPositionMap"
          :sort-key="rosterSortKey"
          :sort-direction="rosterSortDirection"
          @select-player="selectPlayer"
          @sort="sortRoster"
          @hover-player="handleHoverPlayer"
          @leave-player="handleLeavePlayer"
          @inspect-player="handleInspectPlayer"
        />

        <TacticsInstructionsDeck
          :instructions="tacticsStore.currentSetup?.instructions ?? []"
          @toggle-instruction="(inst, enabled) => tacticsStore.setInstruction(inst, enabled)"
        />
      </div>
    </div>

    <!-- Floating Player Inspector (hover or list info button) -->
    <TacticsPlayerInspector
      v-if="inspectedPlayerState"
      :player="inspectedPlayer"
      :overall="inspectedPlayer ? overallRating(inspectedPlayer) : 0"
      :original-position="inspectedOriginalPosition"
      :assigned-position="<PositionCode>inspectedAssignedPosition"
      :affinity="inspectedPositionAffinity"
      :attributes="inspectedAttributes"
      :x="inspectedPlayerState.x"
      :y="inspectedPlayerState.y"
      :pinned="inspectedPlayerState.pinned"
      @close="inspectedPlayerState = null"
    />

    <!-- Context Menus -->
    <div
      v-if="positionMenu?.type === 'position'"
      class="position-menu"
      :style="{ left: `${positionMenu.x}px`, top: `${positionMenu.y}px` }"
      role="menu"
      :aria-label="t('tacticsView.zonePosTitle')"
      @click.stop
      @contextmenu.prevent
    >
      <span class="menu-title">{{ t('tacticsView.zonePosTitle') }}</span>
      <button
        v-for="position in positionMenuOptions"
        :key="position"
        type="button"
        role="menuitem"
        :class="{ active: position === slotPosition(positionMenu.slot) }"
        @click="chooseSlotPosition(positionMenu.slot, position)"
      >
        {{ position }}
      </button>
    </div>

    <div
      v-if="positionMenu?.type === 'player'"
      class="position-menu"
      :style="{ left: `${positionMenu.x}px`, top: `${positionMenu.y}px` }"
      role="menu"
      :aria-label="t('tacticsView.playerMenuTitle')"
      @click.stop
      @contextmenu.prevent
    >
      <span class="menu-title">{{ t('tacticsView.playerMenuTitle') }}</span>
      <template v-if="playerMenuPositions.length > 0 && positionMenu.slot !== undefined">
        <button
          v-for="position in playerMenuPositions"
          :key="position"
          type="button"
          role="menuitem"
          :class="{ active: position === slotPosition(positionMenu.slot) }"
          @click="chooseSlotPosition(positionMenu.slot, position)"
        >
          {{ t('tacticsView.playAs', { pos: position }) }}
        </button>
      </template>
      <button
        type="button"
        role="menuitem"
        :disabled="isGoalkeeperById(positionMenu.playerId)"
        @click="removePlayerFromLineup(positionMenu.playerId)"
      >
        {{
          isGoalkeeperById(positionMenu.playerId) ? t('tacticsView.gkRequiredMenu') : t('tacticsView.removeLineup')
        }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { useSaveStore } from '@/stores/useSaveStore'
import { useTacticsStore } from '@/stores/useTacticsStore'
import {
  GOALKEEPER_ZONE_SLOT,
  TACTICAL_ZONE_COUNT,
  TACTICAL_ZONE_LAYOUT_VERSION,
} from '@eleven/shared-types'
import type {
  Formation,
  LineupEntry,
  Player,
  PositionCode,
  TacticalInstruction,
} from '@eleven/shared-types'
import playersRepo from '@/db/repositories/playersRepo'
import FootballPitch, { type PitchPlayer, type PitchZone } from '@/components/app/FootballPitch.vue'
import TacticsCommandBar from '@/components/tactics/TacticsCommandBar.vue'
import TacticsBenchDeck from '@/components/tactics/TacticsBenchDeck.vue'
import TacticsInstructionsDeck from '@/components/tactics/TacticsInstructionsDeck.vue'
import TacticsPlayerInspector from '@/components/tactics/TacticsPlayerInspector.vue'
import { calculatePlayerOverall, positionRank, primaryPosition } from '@/utils/playerPositions'

interface TacticalSlot {
  x: number
  y: number
  positions: PositionCode[]
}

interface FieldZone extends TacticalSlot {
  slot: number
  isGoalkeeper?: boolean
}

type RosterSortKey =
  | 'name'
  | 'position'
  | 'age'
  | 'overall'
  | 'fitness'
  | 'morale'
  | 'passing'
  | 'defending'

const { t } = useI18n()
const router = useRouter()
const saveStore = useSaveStore()
const tacticsStore = useTacticsStore()

const players = ref<Player[]>([])
const selectedPlayerId = ref('')
const loading = ref(true)
const statusMessage = ref('')
const loadError = ref('')
type ContextMenu =
  | { type: 'position'; slot: number; x: number; y: number }
  | { type: 'player'; playerId: string; slot?: number; x: number; y: number }
const positionMenu = ref<ContextMenu | null>(null)
const rosterSortKey = ref<RosterSortKey>('overall')
const rosterSortDirection = ref<'asc' | 'desc'>('desc')
const formations: Formation[] = ['4-4-2', '4-3-3', '3-5-2', '5-4-1']
const instructions: TacticalInstruction[] = [
  'high_press',
  'long_ball',
  'possession',
  'counter_attack',
  'high_defensive_line',
  'low_defensive_line',
]

const zone = (x: number, y: number, ...positions: PositionCode[]): TacticalSlot => ({
  x,
  y,
  positions,
})

const slots: Record<Formation, TacticalSlot[]> = {
  '4-3-3': [
    zone(50, 92, 'GK'),
    zone(12, 74, 'LB', 'LWB'),
    zone(36, 76, 'CB', 'CDM'),
    zone(64, 76, 'CB', 'CDM'),
    zone(88, 74, 'RB', 'RWB'),
    zone(30, 52, 'CM', 'CAM', 'LM'),
    zone(50, 58, 'CDM', 'CM'),
    zone(70, 52, 'CM', 'CAM', 'RM'),
    zone(16, 26, 'LW', 'LM', 'CF'),
    zone(50, 18, 'ST', 'CF'),
    zone(84, 26, 'RW', 'RM', 'CF'),
  ],
  '4-4-2': [
    zone(50, 92, 'GK'),
    zone(12, 74, 'LB', 'LWB'),
    zone(36, 76, 'CB', 'CDM'),
    zone(64, 76, 'CB', 'CDM'),
    zone(88, 74, 'RB', 'RWB'),
    zone(14, 50, 'LM', 'LW'),
    zone(38, 54, 'CM', 'CDM'),
    zone(62, 54, 'CM', 'CDM'),
    zone(86, 50, 'RM', 'RW'),
    zone(38, 22, 'ST', 'CF'),
    zone(62, 22, 'ST', 'CF'),
  ],
  '3-5-2': [
    zone(50, 92, 'GK'),
    zone(28, 76, 'CB', 'LB'),
    zone(50, 78, 'CB', 'CDM'),
    zone(72, 76, 'CB', 'RB'),
    zone(10, 50, 'LWB', 'LM', 'LB'),
    zone(32, 54, 'CM', 'CDM'),
    zone(50, 60, 'CDM', 'CM'),
    zone(68, 54, 'CM', 'CDM'),
    zone(90, 50, 'RWB', 'RM', 'RB'),
    zone(38, 22, 'ST', 'CF'),
    zone(62, 22, 'ST', 'CF'),
  ],
  '5-4-1': [
    zone(50, 92, 'GK'),
    zone(10, 72, 'LWB', 'LB'),
    zone(30, 76, 'CB', 'LB'),
    zone(50, 78, 'CB', 'CDM'),
    zone(70, 76, 'CB', 'RB'),
    zone(90, 72, 'RWB', 'RB'),
    zone(14, 50, 'LM', 'LW'),
    zone(38, 54, 'CM', 'CDM'),
    zone(62, 54, 'CM', 'CDM'),
    zone(86, 50, 'RM', 'RW'),
    zone(50, 22, 'ST', 'CF'),
  ],
}

const currentFormation = computed(() => tacticsStore.currentSetup?.formation ?? '4-4-2')
const FIELD_COLUMN_X = [12, 31, 50, 69, 88]
const FIELD_ROW_Y = [12, 28, 48, 66, 80]
const FIELD_ZONE_POSITIONS: PositionCode[][][] = [
  [
    ['LW'],
    ['CF', 'ST'],
    ['CF', 'ST'],
    ['CF', 'ST'],
    ['RW'],
  ],
  [
    ['LW', 'LM', 'ST'],
    ['CAM', 'ST', 'CF'],
    ['CAM', 'ST', 'CF'],
    ['CAM', 'ST', 'CF'],
    ['RW', 'RM', 'ST'],
  ],
  [
    ['LM', 'CM', 'LWB'],
    ['CM', 'CDM', 'CAM'],
    ['CM', 'CDM', 'CAM'],
    ['CM', 'CDM', 'CAM'],
    ['RM', 'CM', 'RWB'],
  ],
  [
    ['LB', 'LWB'],
    ['CB', 'CDM'],
    ['CB', 'CDM'],
    ['CB', 'CDM'],
    ['RB', 'RWB'],
  ],
  [
    ['LB', 'LWB'],
    ['CB'],
    ['CB'],
    ['CB'],
    ['RB', 'RWB'],
  ],
]
const fieldZones: FieldZone[] = [
  ...FIELD_ROW_Y.flatMap((y, row) =>
    FIELD_COLUMN_X.map((x, column) => ({
      slot: row * FIELD_COLUMN_X.length + column,
      x,
      y,
      positions: FIELD_ZONE_POSITIONS[row]?.[column] ?? ['CM'],
    })),
  ),
  {
    slot: GOALKEEPER_ZONE_SLOT,
    x: 50,
    y: 94,
    positions: ['GK'],
    isGoalkeeper: true,
  },
]
const lineupBySlot = computed(() => {
  const result = new Map<number, LineupEntry>()
  tacticsStore.currentSetup?.lineup.forEach((entry, index) => {
    result.set(entry.slot ?? index, entry)
  })
  return result
})
const positionMenuOptions = computed(() =>
  positionMenu.value?.type === 'position'
    ? (fieldZones[positionMenu.value.slot]?.positions ?? [])
    : [],
)
const playerMenuPositions = computed(() =>
  positionMenu.value?.type === 'player' && positionMenu.value.slot !== undefined
    ? (fieldZones[positionMenu.value.slot]?.positions ?? [])
    : [],
)
const pitchPlayers = computed<PitchPlayer[]>(() =>
  [...lineupBySlot.value].flatMap(([slotIndex, entry]) => {
    const zone = fieldZones[slotIndex]
    const player = players.value.find((candidate) => candidate.id === entry.playerId)
    if (!zone || !player) return []
    const position = slotPosition(slotIndex)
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
        position,
        positionOptions: zone.positions,
        isGK: isGoalkeeper(player),
      },
    ]
  }),
)
const pitchZones = computed<PitchZone[]>(() =>
  fieldZones.map((zone, index) => {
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
const rosterColumns: Array<{ key: RosterSortKey; label: string }> = [
  { key: 'name', label: 'Jogador' },
  { key: 'position', label: 'Pos.' },
  { key: 'age', label: 'Id.' },
  { key: 'overall', label: 'OVR' },
  { key: 'fitness', label: 'Cond.' },
  { key: 'morale', label: 'Moral' },
  { key: 'passing', label: 'PAS' },
  { key: 'defending', label: 'DEF' },
]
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
const sortedReserves = computed(() => sortedRoster.value.filter((player) => !isInLineup(player.id)))
const lineupPositionMap = computed(() => {
  const map: Record<string, PositionCode> = {}
  for (const entry of tacticsStore.currentSetup?.lineup ?? []) {
    map[entry.playerId] = <PositionCode>entry.position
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
const inspectedPlayerState = ref<{
  playerId: string
  x: number
  y: number
  pinned: boolean
} | null>(null)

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

function handleHoverPlayer(payload: { playerId: string; x: number; y: number }): void {
  if (inspectedPlayerState.value?.pinned) return
  inspectedPlayerState.value = { ...payload, pinned: false }
}

function handleLeavePlayer(): void {
  if (inspectedPlayerState.value && !inspectedPlayerState.value.pinned) {
    inspectedPlayerState.value = null
  }
}

function handleInspectPlayer(payload: { playerId: string; x: number; y: number }): void {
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

onMounted(async () => {
  loading.value = true
  try {
    const clubId = saveStore.currentSave?.playerClubId
    if (!clubId) {
      loadError.value = t('tacticsView.selectClubError')
      return
    }
    players.value = await playersRepo.getByClubId(clubId)
    await tacticsStore.loadTactics(clubId)
    if (!tacticsStore.currentSetup) throw new Error(t('tacticsView.loadTacticsError', { error: '' }))
    if (tacticsStore.currentSetup.zoneLayoutVersion === TACTICAL_ZONE_LAYOUT_VERSION) {
      normalizeCurrentSetup()
    } else if (tacticsStore.currentSetup.zoneLayoutVersion === 2) {
      migrateFieldZoneSetup()
    } else {
      migrateLegacySetup()
    }
    if (tacticsStore.currentSetup.lineup.length === 0 && !tacticsStore.currentSetup.lineupCleared) {
      initializeDefaultLineup()
    }
    if (!tacticsStore.currentSetup.lineupCleared) ensureGoalkeeperInLineup()
    selectedPlayerId.value = tacticsStore.currentSetup.lineup[0]?.playerId ?? ''
  } catch (error) {
    loadError.value = t('tacticsView.loadTacticsError', { error: error instanceof Error ? error.message : String(error) })
  } finally {
    loading.value = false
  }
})

function overallRating(player: Player): number {
  return calculatePlayerOverall(player)
}

function isGoalkeeper(player: Player): boolean {
  return primaryPosition(player) === 'GK'
}

function primaryPositionCode(player: Player): PositionCode | undefined {
  return primaryPosition(player)
}

function autoPickSquad(): void {
  const setup = tacticsStore.currentSetup
  if (!setup) return

  const available = [...players.value]
    .filter(
      (p) =>
        (p.injuryMatchesRemaining ?? 0) === 0 && (p.suspensionMatchesRemaining ?? 0) === 0,
    )
    .sort((a, b) => {
      const fitA = a.fitness ?? 100
      const fitB = b.fitness ?? 100
      const scoreA = overallRating(a) * (fitA / 100)
      const scoreB = overallRating(b) * (fitB / 100)
      return scoreB - scoreA
    })

  const goalkeeper = available.find(isGoalkeeper)
  if (!goalkeeper) {
    statusMessage.value = t('tacticsView.gkRequired')
    return
  }

  const outfieldPlayers = available.filter((p) => p.id !== goalkeeper.id && !isGoalkeeper(p))
  const occupiedZones = new Set<number>([GOALKEEPER_ZONE_SLOT])
  const lineup: LineupEntry[] = [
    { playerId: goalkeeper.id, position: 'GK', slot: GOALKEEPER_ZONE_SLOT },
  ]

  const formationSlots = slots[currentFormation.value]
  for (const target of formationSlots.slice(1)) {
    const candidateIndex = outfieldPlayers.reduce((bestIndex, player, index) => {
      if (bestIndex < 0) return index
      const bestPlayer = outfieldPlayers[bestIndex]
      if (!bestPlayer) return index
      const candidateAffinity = bestPositionAffinity(player, target.positions)
      const bestAffinity = bestPositionAffinity(bestPlayer, target.positions)
      return candidateAffinity > bestAffinity ||
        (candidateAffinity === bestAffinity && overallRating(player) > overallRating(bestPlayer))
        ? index
        : bestIndex
    }, -1)

    if (candidateIndex < 0) break
    const player = outfieldPlayers.splice(candidateIndex, 1)[0]
    if (!player) continue

    const position = bestPositionFor(player, target.positions)
    const targetZone = findNearestZone(position, target, occupiedZones)
    if (!targetZone) continue
    occupiedZones.add(targetZone.slot)
    lineup.push({
      playerId: player.id,
      position: targetZone.positions.includes(position)
        ? position
        : (targetZone.positions[0] ?? 'CM'),
      slot: targetZone.slot,
    })
  }

  const usedPlayerIds = new Set(lineup.map((l) => l.playerId))
  const remaining = available.filter((p) => !usedPlayerIds.has(p.id))
  const backupGk = remaining.find(isGoalkeeper)
  const remainingOutfield = remaining.filter((p) => p.id !== backupGk?.id)
  const substitutes: string[] = []
  if (backupGk) substitutes.push(backupGk.id)
  for (const sub of remainingOutfield.slice(0, 7 - substitutes.length)) {
    substitutes.push(sub.id)
  }

  tacticsStore.updateLineup({
    ...setup,
    lineup,
    substitutes,
    lineupCleared: false,
    slotPositions: {},
    zoneLayoutVersion: TACTICAL_ZONE_LAYOUT_VERSION,
  })
  statusMessage.value = t('tacticsView.autoPickSuccess')
}

function initializeDefaultLineup(): void {
  const available = [...players.value].sort((a, b) => overallRating(b) - overallRating(a))
  const goalkeeper = available.find(isGoalkeeper)
  if (!goalkeeper) throw new Error(t('tacticsView.gkRequired'))
  const starters = [
    ...(goalkeeper ? [goalkeeper] : []),
    ...available.filter((player) => player.id !== goalkeeper?.id),
  ].slice(0, 11)

  const occupiedZones = new Set<number>()
  const lineup = starters.map((player, index): LineupEntry => {
    const templateSlot = slots[currentFormation.value][index]
    const position = templateSlot?.positions[0] ?? player.positions[0]?.code ?? 'CM'
    const targetZone = findNearestZone(
      position,
      templateSlot ?? { x: 50, y: 50, positions: [] },
      occupiedZones,
    )
    if (!targetZone) throw new Error('Não há zonas disponíveis para montar a escalação')
    occupiedZones.add(targetZone.slot)
    return {
      playerId: player.id,
      position: targetZone.positions.includes(position)
        ? position
        : (targetZone.positions[0] ?? 'CM'),
      slot: targetZone.slot,
    }
  })
  const setup = tacticsStore.currentSetup
  if (!setup) throw new Error('Nenhuma configuração tática foi carregada')
  tacticsStore.updateLineup({
    ...setup,
    lineup,
    lineupCleared: false,
    slotPositions: {},
    zoneLayoutVersion: TACTICAL_ZONE_LAYOUT_VERSION,
  })
}

function setFormation(formation: Formation): void {
  const setup = tacticsStore.currentSetup
  if (!setup || setup.formation === formation) return
  if (setup.lineup.length === 0) {
    tacticsStore.updateLineup({ ...setup, formation, lineupCleared: true })
    statusMessage.value = ''
    return
  }

  const goalkeeper = setup.lineup
    .map((entry) => players.value.find((player) => player.id === entry.playerId))
    .find((player): player is Player => Boolean(player && isGoalkeeper(player)))
  if (!goalkeeper) {
    statusMessage.value = t('tacticsView.gkKeep')
    return
  }

  const outfieldPlayers = setup.lineup
    .map((entry) => players.value.find((player) => player.id === entry.playerId))
    .filter((player): player is Player => Boolean(player && !isGoalkeeper(player)))
  const occupiedZones = new Set<number>([GOALKEEPER_ZONE_SLOT])
  const lineup: LineupEntry[] = [
    { playerId: goalkeeper.id, position: 'GK', slot: GOALKEEPER_ZONE_SLOT },
  ]

  for (const target of slots[formation].slice(1).slice(0, outfieldPlayers.length)) {
    const candidateIndex = outfieldPlayers.reduce((bestIndex, player, index) => {
      if (bestIndex < 0) return index
      const bestPlayer = outfieldPlayers[bestIndex]
      if (!bestPlayer) return index
      const candidateAffinity = bestPositionAffinity(player, target.positions)
      const bestAffinity = bestPositionAffinity(bestPlayer, target.positions)
      return candidateAffinity > bestAffinity ||
        (candidateAffinity === bestAffinity && overallRating(player) > overallRating(bestPlayer))
        ? index
        : bestIndex
    }, -1)
    if (candidateIndex < 0) break
    const player = outfieldPlayers.splice(candidateIndex, 1)[0]
    if (!player) continue

    const position = bestPositionFor(player, target.positions)
    const targetZone = findNearestZone(position, target, occupiedZones)
    if (!targetZone) throw new Error('Não há quadrantes disponíveis para a formação escolhida')
    occupiedZones.add(targetZone.slot)
    lineup.push({
      playerId: player.id,
      position: targetZone.positions.includes(position)
        ? position
        : (targetZone.positions[0] ?? 'CM'),
      slot: targetZone.slot,
    })
  }

  tacticsStore.updateLineup({
    ...setup,
    formation,
    lineup,
    slotPositions: {},
  })
  if (!lineup.some((entry) => entry.playerId === selectedPlayerId.value)) {
    selectedPlayerId.value = goalkeeper.id
  }
  statusMessage.value = ''
}

function bestPositionAffinity(player: Player, positions: PositionCode[]): number {
  return Math.max(
    0,
    ...player.positions
      .filter((position) => positions.includes(position.code))
      .map((position) => position.familiarity),
  )
}

function bestPositionFor(player: Player, positions: PositionCode[]): PositionCode {
  return (
    player.positions
      .filter((position) => positions.includes(position.code))
      .sort((a, b) => b.familiarity - a.familiarity)[0]?.code ??
    positions[0] ??
    primaryPositionCode(player) ??
    'CM'
  )
}

function toggleInstruction(instruction: TacticalInstruction): void {
  const active = tacticsStore.currentSetup?.instructions.includes(instruction) ?? false
  tacticsStore.setInstruction(instruction, !active)
}

function isInLineup(playerId: string): boolean {
  return tacticsStore.currentSetup?.lineup.some((entry) => entry.playerId === playerId) ?? false
}

function lineupPosition(playerId: string): string | undefined {
  return tacticsStore.currentSetup?.lineup.find((entry) => entry.playerId === playerId)?.position
}

function slotPosition(slot: number): PositionCode {
  const definition = fieldZones[slot]
  const entry = lineupBySlot.value.get(slot)
  const stored = entry?.position ?? tacticsStore.currentSetup?.slotPositions?.[slot]
  return stored && definition?.positions.includes(stored as PositionCode)
    ? (stored as PositionCode)
    : (definition?.positions[0] ?? 'CM')
}

function positionClass(position?: string): string {
  const code = position?.split(/\s*\/\s*/)[0]
  if (code === 'GK') return 'position-goalkeeper'
  if (['LW', 'RW', 'CF', 'ST'].includes(code ?? '')) return 'position-attack'
  if (['LB', 'RB', 'LWB', 'RWB', 'CB'].includes(code ?? '')) return 'position-defense'
  if (['CDM', 'CM', 'LM', 'RM', 'CAM'].includes(code ?? '')) return 'position-midfield'
  return ''
}

function findNearestZone(
  position: PositionCode,
  point: Pick<TacticalSlot, 'x' | 'y'>,
  occupiedZones: Set<number>,
): FieldZone | undefined {
  const availableZones = fieldZones.filter((zone) => !occupiedZones.has(zone.slot))
  const compatibleZones = availableZones.filter((zone) => zone.positions.includes(position))
  return (compatibleZones.length > 0 ? compatibleZones : availableZones).reduce<
    FieldZone | undefined
  >((nearest, zone) => {
    if (!nearest) return zone
    const zoneDistance = (zone.x - point.x) ** 2 + (zone.y - point.y) ** 2
    const nearestDistance = (nearest.x - point.x) ** 2 + (nearest.y - point.y) ** 2
    return zoneDistance < nearestDistance ? zone : nearest
  }, undefined)
}

function migrateLegacySetup(): void {
  const setup = tacticsStore.currentSetup
  if (!setup) return

  const legacyFormation = slots[setup.formation]
  const occupiedZones = new Set<number>()
  const legacyToFieldZone = new Map<number, number>()
  const lineup = setup.lineup.map((entry, index) => {
    const legacySlot = entry.slot ?? index
    const position = entry.position as PositionCode
    const point = legacyFormation[legacySlot] ?? { x: 50, y: 50, positions: [] }
    const targetZone = findNearestZone(position, point, occupiedZones)
    if (!targetZone) throw new Error('Não há zonas disponíveis para migrar a escalação salva')
    occupiedZones.add(targetZone.slot)
    legacyToFieldZone.set(legacySlot, targetZone.slot)
    return {
      ...entry,
      position: targetZone.positions.includes(position)
        ? position
        : (targetZone.positions[0] ?? 'CM'),
      slot: targetZone.slot,
    }
  })

  const slotPositions: Record<number, PositionCode> = {}
  for (const [legacySlot, position] of Object.entries(setup.slotPositions ?? {})) {
    const oldSlot = Number(legacySlot)
    const mappedSlot = legacyToFieldZone.get(oldSlot)
    if (mappedSlot !== undefined && fieldZones[mappedSlot]?.positions.includes(position)) {
      slotPositions[mappedSlot] = position
      continue
    }
    const point = legacyFormation[oldSlot] ?? { x: 50, y: 50, positions: [] }
    const claimedZones = new Set([...occupiedZones, ...Object.keys(slotPositions).map(Number)])
    const targetZone = findNearestZone(position, point, claimedZones)
    if (targetZone) slotPositions[targetZone.slot] = position
  }

  tacticsStore.updateLineup({
    ...setup,
    lineup,
    slotPositions,
    zoneLayoutVersion: TACTICAL_ZONE_LAYOUT_VERSION,
  })
}

function migrateFieldZoneSetup(): void {
  const setup = tacticsStore.currentSetup
  if (!setup) return

  const goalkeeper = players.value.find(isGoalkeeper)
  const occupiedZones = new Set<number>()
  const lineup = setup.lineup.map((entry, index) => {
    const player = players.value.find((candidate) => candidate.id === entry.playerId)
    if (player?.id === goalkeeper?.id) {
      occupiedZones.add(GOALKEEPER_ZONE_SLOT)
      return { ...entry, position: 'GK', slot: GOALKEEPER_ZONE_SLOT }
    }

    let slot = entry.slot ?? index
    if (slot === GOALKEEPER_ZONE_SLOT || !fieldZones[slot] || occupiedZones.has(slot)) {
      const replacement = fieldZones.find(
        (zone) => !zone.isGoalkeeper && !occupiedZones.has(zone.slot),
      )
      if (!replacement) throw new Error('Não há zonas disponíveis para migrar a escalação salva')
      slot = replacement.slot
    }
    occupiedZones.add(slot)
    const zone = fieldZones[slot]
    return {
      ...entry,
      slot,
      position:
        zone?.positions.includes(entry.position as PositionCode) === true
          ? entry.position
          : (zone?.positions[0] ?? 'CM'),
    }
  })

  const slotPositions: Record<number, PositionCode> = {}
  for (const [slot, position] of Object.entries(setup.slotPositions ?? {})) {
    const numericSlot = Number(slot)
    if (
      numericSlot !== GOALKEEPER_ZONE_SLOT &&
      fieldZones[numericSlot]?.positions.includes(position)
    ) {
      slotPositions[numericSlot] = position
    }
  }
  tacticsStore.updateLineup({
    ...setup,
    lineup,
    slotPositions,
    zoneLayoutVersion: TACTICAL_ZONE_LAYOUT_VERSION,
  })
}

function normalizeCurrentSetup(): void {
  const setup = tacticsStore.currentSetup
  if (!setup) return

  const occupiedZones = new Set<number>()
  const lineup = setup.lineup.map((entry, index) => {
    let slot = entry.slot ?? index
    if (!fieldZones[slot] || occupiedZones.has(slot)) {
      const replacement = fieldZones.find((zone) => !occupiedZones.has(zone.slot))
      if (!replacement) throw new Error('Não há zonas disponíveis para normalizar a escalação')
      slot = replacement.slot
    }
    occupiedZones.add(slot)
    const zone = fieldZones[slot]
    return {
      ...entry,
      slot,
      position:
        zone?.positions.includes(entry.position as PositionCode) === true
          ? entry.position
          : (zone?.positions[0] ?? 'CM'),
    }
  })
  const slotPositions: Record<number, PositionCode> = {}
  for (const [slot, position] of Object.entries(setup.slotPositions ?? {})) {
    if (fieldZones[Number(slot)]?.positions.includes(position)) {
      slotPositions[Number(slot)] = position
    }
  }
  tacticsStore.updateLineup({
    ...setup,
    lineup,
    slotPositions,
    zoneLayoutVersion: TACTICAL_ZONE_LAYOUT_VERSION,
  })
}

function ensureGoalkeeperInLineup(): void {
  const setup = tacticsStore.currentSetup
  if (!setup || setup.lineupCleared) return
  const goalkeeper = players.value.find(isGoalkeeper)
  if (!goalkeeper) throw new Error('O elenco precisa ter ao menos um goleiro para montar a tática')

  const lineup = setup.lineup.map((entry) => ({ ...entry }))
  const goalkeeperIndex = lineup.findIndex((entry) => entry.playerId === goalkeeper.id)
  const goalkeeperOccupantIndex = lineup.findIndex((entry) => entry.slot === GOALKEEPER_ZONE_SLOT)
  if (goalkeeperIndex >= 0) {
    const formerGoalkeeperZone = lineup[goalkeeperIndex]?.slot
    if (goalkeeperOccupantIndex >= 0 && goalkeeperOccupantIndex !== goalkeeperIndex) {
      const occupant = lineup[goalkeeperOccupantIndex]
      const replacementZone = fieldZones.find(
        (zone) => !zone.isGoalkeeper && !lineup.some((entry) => entry.slot === zone.slot),
      )
      if (occupant && replacementZone) {
        lineup[goalkeeperOccupantIndex] = {
          ...occupant,
          slot: replacementZone.slot,
          position: replacementZone.positions[0] ?? 'CM',
        }
      } else if (occupant) {
        lineup.splice(goalkeeperOccupantIndex, 1)
      }
    }
    const updatedGoalkeeperIndex = lineup.findIndex((entry) => entry.playerId === goalkeeper.id)
    if (updatedGoalkeeperIndex >= 0) {
      lineup[updatedGoalkeeperIndex] = {
        playerId: goalkeeper.id,
        position: 'GK',
        slot: GOALKEEPER_ZONE_SLOT,
      }
    }
    if (formerGoalkeeperZone === GOALKEEPER_ZONE_SLOT) {
      tacticsStore.updateLineup(lineup)
      return
    }
  } else {
    if (goalkeeperOccupantIndex >= 0) lineup.splice(goalkeeperOccupantIndex, 1)
    if (lineup.length >= 11) lineup.pop()
    lineup.push({
      playerId: goalkeeper.id,
      position: 'GK',
      slot: GOALKEEPER_ZONE_SLOT,
    })
  }
  tacticsStore.updateLineup(lineup)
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

function rosterSortAria(key: RosterSortKey): 'ascending' | 'descending' | 'none' {
  return rosterSortKey.value === key
    ? rosterSortDirection.value === 'asc'
      ? 'ascending'
      : 'descending'
    : 'none'
}

function rosterSortIndicator(key: RosterSortKey): string {
  if (rosterSortKey.value !== key) return '↕'
  return rosterSortDirection.value === 'asc' ? '↑' : '↓'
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

function closePositionMenu(): void {
  if (positionMenu.value) positionMenu.value = null
}

function chooseSlotPosition(slot: number, position: PositionCode): void {
  tacticsStore.setSlotPosition(slot, position)
  closePositionMenu()
  statusMessage.value = ''
}

function clearSelection(): void {
  selectedPlayerId.value = ''
  closePositionMenu()
}

function clearLineup(): void {
  const setup = tacticsStore.currentSetup
  if (!setup) return
  tacticsStore.updateLineup({
    ...setup,
    lineup: [],
    lineupCleared: true,
  })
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
      lineup[currentIndex] = { ...currentEntry, playerId: targetEntry.playerId }
      lineup[targetIndex] = { ...targetEntry, playerId: currentEntry.playerId }
    } else {
      const currentEntry = lineup[currentIndex]
      if (!currentEntry) return
      lineup[currentIndex] = { ...currentEntry, playerId }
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
    lineup[targetIndex] = { ...targetEntry, playerId: currentId }
    tacticsStore.updateLineup(lineup)
    statusMessage.value = ''
    clearSelection()
    return
  }

  selectedPlayerId.value = playerId
  closePositionMenu()
}

function handleZoneClick(slot: number): void {
  const currentId = selectedPlayerId.value
  if (!currentId) return
  handlePlayerDrop({ playerId: currentId, slot })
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

function openPlayerProfile(playerId: string): void {
  router.push({ name: 'player', params: { id: playerId } })
}

function startRosterDrag(event: DragEvent, player: Player): void {
  if (!event.dataTransfer) return
  event.dataTransfer.setData('text/plain', player.id)
  event.dataTransfer.effectAllowed = 'move'
  selectedPlayerId.value = player.id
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
  const lineup: LineupEntry[] = []
  setup.lineup.forEach((entry, index) => {
    const slot = entry.slot ?? index
    if (
      !validPlayerIds.has(entry.playerId) ||
      slot < 0 ||
      slot >= TACTICAL_ZONE_COUNT ||
      seenSlots.has(slot)
    ) {
      return
    }
    seenSlots.add(slot)
    lineup.push({
      playerId: entry.playerId,
      position: slotPosition(slot),
      slot,
    })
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
    const target = targetIndex >= 0 ? lineup[targetIndex] : undefined
    const newEntry: LineupEntry = {
      playerId: payload.playerId,
      position: slotPosition(targetSlot),
      slot: targetSlot,
    }
    if (targetIndex >= 0) {
      if (target) {
        lineup[targetIndex] = {
          playerId: newEntry.playerId,
          position: newEntry.position,
          slot: targetSlot,
        }
      }
    } else {
      lineup.push(newEntry)
    }
  }

  tacticsStore.updateLineup(lineup)
  selectedPlayerId.value = ''
  closePositionMenu()
  statusMessage.value = ''
}

function handleSave(): void {
  const clubId = saveStore.currentSave?.playerClubId
  try {
    if (!clubId) throw new Error(t('tacticsView.selectClubError'))
    tacticsStore.saveSetup(clubId)
    statusMessage.value = t('tacticsView.savedSuccess')
  } catch (error) {
    statusMessage.value = t('tacticsView.savedError', { error: error instanceof Error ? error.message : String(error) })
  }
}
</script>

<style scoped>
.board {
  justify-self: center;
  --pitch-green: #0b1712;
  border-color: rgba(117, 255, 158, 0.28) !important;
}

.position-menu {
  position: fixed;
  z-index: 50;
  display: grid;
  min-width: 130px;
  gap: 4px;
  padding: 8px;
  border: 1px solid var(--color-outline-variant, rgba(255, 255, 255, 0.15));
  border-radius: 12px;
  background: var(--color-surface-container-high, #252a37);
  box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.5);
}

.menu-title {
  padding: 2px 6px 4px;
  color: var(--color-on-surface-variant, #bacbb9);
  font-size: 10px;
  text-transform: uppercase;
  font-weight: 600;
  letter-spacing: 0.05em;
}

.position-menu button {
  padding: 6px 10px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--color-on-surface, #dee2f3);
  font-family: var(--font-mono, monospace);
  font-size: 12px;
  font-weight: 500;
  text-align: left;
  cursor: pointer;
  transition: all 0.15s ease;
}

.position-menu button:hover,
.position-menu button.active {
  background: var(--color-primary, #75ff9e);
  color: var(--color-on-primary, #003918);
  font-weight: 700;
}

.position-menu button:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
</style>
