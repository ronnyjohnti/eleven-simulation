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
      aria-label="Escolher posição da zona"
      @click.stop
      @contextmenu.prevent
    >
      <span class="menu-title">Posição do quadrante</span>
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
      aria-label="Opções do jogador"
      @click.stop
      @contextmenu.prevent
    >
      <span class="menu-title">Jogador</span>
      <template v-if="playerMenuPositions.length > 0 && positionMenu.slot !== undefined">
        <button
          v-for="position in playerMenuPositions"
          :key="position"
          type="button"
          role="menuitem"
          :class="{ active: position === slotPosition(positionMenu.slot) }"
          @click="chooseSlotPosition(positionMenu.slot, position)"
        >
          Jogar como {{ position }}
        </button>
      </template>
      <button
        type="button"
        role="menuitem"
        :disabled="isGoalkeeperById(positionMenu.playerId)"
        @click="removePlayerFromLineup(positionMenu.playerId)"
      >
        {{
          isGoalkeeperById(positionMenu.playerId) ? 'Goleiro obrigatório' : 'Remover da escalação'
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
    ['LW', 'LM'],
    ['CF', 'ST', 'CAM'],
    ['CF', 'ST'],
    ['CF', 'ST', 'CAM'],
    ['RW', 'RM'],
  ],
  [
    ['LW', 'LM', 'CF'],
    ['LM', 'CAM', 'CF'],
    ['CAM', 'CF', 'ST'],
    ['CAM', 'CF', 'ST'],
    ['RW', 'RM', 'CF'],
  ],
  [
    ['LM', 'CM', 'LW'],
    ['CM', 'CAM', 'CDM'],
    ['CDM', 'CM', 'CAM'],
    ['CM', 'CAM', 'CDM'],
    ['RM', 'CM', 'RW'],
  ],
  [
    ['LB', 'LWB', 'LM'],
    ['LB', 'CB', 'CDM'],
    ['CB', 'CDM', 'CM'],
    ['RB', 'CB', 'CDM'],
    ['RB', 'RWB', 'RM'],
  ],
  [
    ['LB', 'LWB'],
    ['CB', 'LB', 'CDM'],
    ['CB', 'CDM', 'CM'],
    ['CB', 'RB', 'CDM'],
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
      ...(player ? { playerRating: overallRating(player) } : {}),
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
    { key: 'finishing', label: 'Finalização', value: attributes.finishing },
    { key: 'passing', label: 'Passe', value: attributes.passing },
    { key: 'defending', label: 'Marcação', value: attributes.defending },
    { key: 'speed', label: 'Velocidade', value: attributes.speed },
    { key: 'physical', label: 'Físico', value: attributes.physical },
    { key: 'technique', label: 'Técnica', value: attributes.technique },
    { key: 'reflexes', label: 'Reflexos', value: attributes.reflexes },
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
      loadError.value = 'Selecione um clube para editar as táticas.'
      return
    }
    players.value = await playersRepo.getByClubId(clubId)
    await tacticsStore.loadTactics(clubId)
    if (!tacticsStore.currentSetup) throw new Error('Nenhuma configuração tática foi carregada')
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
    loadError.value = `Não foi possível carregar as táticas: ${error instanceof Error ? error.message : String(error)}`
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
    statusMessage.value = 'O elenco precisa ter ao menos um goleiro apto.'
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
  statusMessage.value = 'Time escalado automaticamente pelo Auxiliar Técnico!'
}

function initializeDefaultLineup(): void {
  const available = [...players.value].sort((a, b) => overallRating(b) - overallRating(a))
  const goalkeeper = available.find(isGoalkeeper)
  if (!goalkeeper) throw new Error('O elenco precisa ter ao menos um goleiro para montar a tática')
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
    statusMessage.value = 'A escalação precisa manter um goleiro.'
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
      statusMessage.value = 'O goleiro é obrigatório e só pode ocupar seu quadrante exclusivo.'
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
      statusMessage.value = 'O goleiro é obrigatório e só pode ocupar seu quadrante exclusivo.'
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
      ? 'O goleiro deve permanecer no quadrante exclusivo de goleiro.'
      : 'Esse quadrante é exclusivo para um goleiro.'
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
    statusMessage.value =
      'A escalação já tem 11 titulares; solte em uma zona ocupada para substituir.'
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
    if (!clubId) throw new Error('Nenhum clube selecionado')
    tacticsStore.saveSetup(clubId)
    statusMessage.value = 'Táticas salvas'
  } catch (error) {
    statusMessage.value = `Erro ao salvar: ${error instanceof Error ? error.message : String(error)}`
  }
}
</script>

<style scoped>
.tactics-page {
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: var(--spacing-sm);
  overflow: hidden;
}
.toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--spacing-sm);
  flex: 0 0 auto;
}
.heading,
.controls,
.control {
  display: flex;
  align-items: center;
}
.heading {
  gap: var(--spacing-sm);
  min-width: 0;
}
.heading h1 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 20px;
  color: var(--color-text);
  white-space: nowrap;
}
.save-state {
  color: var(--color-text-secondary);
  font-size: 11px;
}
.controls {
  gap: var(--spacing-sm);
}
.control {
  gap: 6px;
  color: var(--color-text-secondary);
  font-size: 11px;
}
.control select {
  padding: 7px 10px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-control);
  background: var(--color-surface);
  color: var(--color-text);
  font: inherit;
}
.tactics-layout {
  flex: 1 1 0;
  display: grid;
  grid-template-columns: minmax(270px, 0.85fr) minmax(260px, 0.9fr) minmax(250px, 0.85fr);
  gap: var(--spacing-sm);
  min-height: 0;
}
.pitch-panel,
.panel {
  min-width: 0;
  min-height: 0;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  background: var(--color-surface);
  box-shadow: var(--shadow-card);
}
.pitch-panel {
  display: flex;
  flex-direction: column;
  padding: 0;
  border: 0;
  background: transparent;
  box-shadow: none;
}
.panel {
  display: flex;
  flex-direction: column;
  padding: var(--spacing-sm);
}
.panel-heading {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  flex: 0 0 auto;
  margin-bottom: 8px;
}
.panel-heading h2,
.instructions-panel h2 {
  margin: 0;
  color: var(--color-text);
  font-size: 13px;
  font-weight: 650;
}
.panel-heading > span {
  color: var(--color-text-secondary);
  font-family: var(--font-mono);
  font-size: 10px;
  white-space: nowrap;
}
.lineup-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--color-text-secondary);
  font-family: var(--font-mono);
  font-size: 10px;
  white-space: nowrap;
}
.clear-selection {
  padding: 4px 7px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-control);
  background: var(--color-surface);
  color: var(--color-text-secondary);
  font: inherit;
  cursor: pointer;
}
.clear-selection:hover:not(:disabled) {
  border-color: var(--color-primary);
  color: var(--color-primary);
}
.clear-selection:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.position-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 8px;
  margin-bottom: 6px;
  font-family: var(--font-mono);
  font-size: 9px;
  font-weight: 700;
}
.pitch-frame {
  display: grid;
  flex: 1 1 auto;
  place-items: center;
  min-height: 0;
}
.board {
  justify-self: center;
  --pitch-green: #0b1712;
  border-color: rgba(117, 255, 158, 0.28) !important;
}
.roster-table-wrap {
  flex: 1;
  min-height: 0;
  overflow: auto;
}
.roster-table {
  width: 100%;
  min-width: 550px;
  border-collapse: collapse;
  white-space: nowrap;
}
.roster-table th,
.roster-table td {
  padding: 7px 8px;
  border-bottom: 1px solid var(--color-border);
  color: var(--color-text);
  font-size: 10px;
}
.roster-table th {
  position: sticky;
  top: 0;
  z-index: 1;
  background: var(--color-surface-muted);
  color: var(--color-text-secondary);
  font-family: var(--font-mono);
  font-size: 9px;
  text-align: left;
}
.roster-table .roster-group th {
  position: static;
  padding-top: 10px;
  padding-bottom: 5px;
  background: var(--color-surface);
  color: var(--color-text-secondary);
  font-size: 9px;
  text-transform: uppercase;
}
.roster-group span {
  margin-left: 4px;
  color: var(--color-primary);
}
.roster-table th button {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  cursor: pointer;
}
.roster-table th[aria-sort='ascending'] button,
.roster-table th[aria-sort='descending'] button {
  color: var(--color-primary);
}
.roster-table th button span {
  opacity: 0.6;
}
.roster-table td.numeric {
  font-variant-numeric: tabular-nums;
  text-align: right;
}
.roster-table tbody tr {
  cursor: grab;
  user-select: none;
}
.roster-table tbody tr:hover {
  background: var(--color-surface-muted);
}
.roster-table tbody tr:active {
  cursor: grabbing;
}
.roster-table tbody tr.picked {
  background: color-mix(in srgb, var(--color-primary) 8%, var(--color-surface));
}
.roster-table tbody tr.selected {
  outline: 1px solid var(--color-primary);
  outline-offset: -1px;
}
.roster-table td.player-name {
  max-width: 150px;
  overflow: hidden;
  font-weight: 600;
  text-overflow: ellipsis;
}
.roster-table td.rating {
  color: var(--color-primary);
  font-weight: 700;
}
.position-badge {
  display: inline-block;
  padding: 1px 5px;
  border: 1px solid currentColor;
  border-radius: var(--radius-pill);
  font-family: var(--font-mono);
  font-size: 9px;
  font-weight: 700;
  line-height: 1.5;
}
.position-attack {
  color: var(--color-position-attack);
}
.position-midfield {
  color: var(--color-position-midfield);
}
.position-defense {
  color: var(--color-position-defense);
}
.position-goalkeeper {
  color: var(--color-position-goalkeeper);
}
.overall {
  color: var(--color-primary);
  font-family: var(--font-display);
  font-size: 14px;
  font-weight: 700;
}
.player-summary {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--color-border);
}
.summary-copy {
  flex: 1;
  min-width: 0;
}
.player-profile-link {
  display: block;
  overflow: hidden;
  margin: 0 0 3px;
  padding: 0;
  border: 0;
  background: none;
  color: var(--color-text);
  font: inherit;
  font-size: 13px;
  font-weight: 650;
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: pointer;
}
.player-profile-link:hover {
  color: var(--color-primary);
  text-decoration: underline;
}
.summary-copy span {
  color: var(--color-text-secondary);
  font-size: 10px;
}
.player-position-summary {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 10px;
  margin-top: 5px;
  color: var(--color-text-secondary);
  font-size: 10px;
}
.player-position-summary .position-badge {
  margin: 0 2px;
}
.overall {
  font-size: 23px;
}
.attribute-list {
  display: grid;
  gap: 10px;
  padding: 14px 0;
}
.attribute {
  display: grid;
  grid-template-columns: 76px minmax(20px, 1fr) 24px;
  align-items: center;
  gap: 8px;
  color: var(--color-text-secondary);
  font-size: 10px;
}
.attribute strong {
  color: var(--color-text);
  font-family: var(--font-mono);
  font-size: 11px;
  text-align: right;
}
.attribute-track {
  height: 5px;
  overflow: hidden;
  border-radius: var(--radius-pill);
  background: var(--color-border);
}
.attribute-track span {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--color-accent);
}
.attribute-track span.strong {
  background: var(--color-primary);
}
.player-condition {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  margin-top: auto;
  padding-top: 10px;
  border-top: 1px solid var(--color-border);
  color: var(--color-text-secondary);
  font-size: 10px;
}
.player-condition strong {
  color: var(--color-text);
  font-family: var(--font-mono);
}
.notice {
  margin: 8px 0;
  color: var(--color-text-secondary);
  font-size: 11px;
}
.notice.error {
  color: var(--color-danger);
}
.instructions-panel {
  display: flex;
  align-items: center;
  gap: var(--spacing-sm);
  flex: 0 0 auto;
  min-width: 0;
}
.instructions-panel h2 {
  flex-shrink: 0;
}
.chip-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.chip {
  padding: 6px 9px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-pill);
  background: var(--color-surface);
  color: var(--color-text-secondary);
  font-family: var(--font-mono);
  font-size: 9px;
  cursor: pointer;
}
.chip.active {
  border-color: var(--color-primary);
  background: var(--color-primary);
  color: var(--color-on-primary);
  font-weight: 700;
}
.position-menu {
  position: fixed;
  z-index: 20;
  display: grid;
  min-width: 120px;
  gap: 3px;
  padding: 7px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-control);
  background: var(--color-surface);
  box-shadow: var(--shadow-lift);
}
.menu-title {
  padding: 3px 6px 5px;
  color: var(--color-text-secondary);
  font-size: 10px;
}
.position-menu button {
  padding: 6px 8px;
  border: 0;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--color-text);
  font-family: var(--font-mono);
  font-size: 11px;
  text-align: left;
  cursor: pointer;
}
.position-menu button:hover,
.position-menu button.active {
  background: var(--color-primary);
  color: var(--color-on-primary);
}
.position-menu button:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

@media (max-width: 1050px) {
  .tactics-layout {
    grid-template-columns: minmax(220px, 0.8fr) minmax(280px, 1fr);
    grid-template-rows: minmax(0, 1.1fr) minmax(0, 0.9fr);
  }
  .pitch-panel {
    grid-column: 1;
    grid-row: 1 / span 2;
  }
  .roster-panel {
    grid-column: 2;
    grid-row: 1;
  }
  .attributes-panel {
    grid-column: 2;
    grid-row: 2;
  }
}
@media (max-width: 700px) {
  .tactics-page {
    gap: 8px;
  }
  .toolbar {
    align-items: flex-start;
  }
  .heading {
    flex-direction: column;
    align-items: flex-start;
    gap: 2px;
  }
  .controls {
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 5px;
  }
  .control {
    flex-direction: column;
    align-items: flex-start;
    gap: 2px;
  }
  .tactics-layout {
    grid-template-columns: minmax(120px, 0.8fr) minmax(150px, 1fr);
    grid-template-rows: minmax(0, 1fr) minmax(0, 0.8fr);
    gap: 8px;
  }
  .pitch-panel {
    grid-column: 1;
    grid-row: 1 / span 2;
  }
  .roster-panel {
    grid-column: 2;
    grid-row: 1;
  }
  .attributes-panel {
    grid-column: 2;
    grid-row: 2;
  }
  .attribute-list {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 5px 8px;
    padding: 8px 0;
  }
  .attribute {
    grid-template-columns: minmax(0, 1fr) 20px;
    gap: 2px 5px;
    font-size: 9px;
  }
  .attribute-track {
    grid-column: 1 / -1;
  }
  .pitch-panel,
  .panel {
    padding: 8px;
  }
  .instructions-panel {
    align-items: flex-start;
    flex-direction: column;
    gap: 5px;
  }
}
</style>
