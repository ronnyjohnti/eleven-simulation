import { DEFAULT_FORMATION } from '@eleven/simulation-engine'
import { defineStore } from 'pinia'
import { ref } from 'vue'
import { TACTICAL_ZONE_COUNT, TACTICAL_ZONE_LAYOUT_VERSION } from '@eleven/shared-types'
import type {
  LineupEntry,
  Player,
  PositionCode,
  TacticalInstruction,
  TacticalSetup,
} from '@eleven/shared-types'
import { useActiveDb } from '@/composables/useActiveDb'
import { getClubTactics, saveClubTactics, type TacticsRecord } from '@/db/repositories/tacticsRepo'

const VALID_FORMATIONS: TacticalSetup['formation'][] = [
  '4-4-2',
  '4-3-3',
  '4-2-3-1',
  '3-5-2',
  '5-4-1',
]
const VALID_STYLES: TacticalSetup['style'][] = ['offensive', 'balanced', 'defensive']
const VALID_INSTRUCTIONS: TacticalInstruction[] = [
  'high_press',
  'long_ball',
  'possession',
  'counter_attack',
  'high_defensive_line',
  'low_defensive_line',
]
const VALID_POSITIONS: PositionCode[] = [
  'GK',
  'CB',
  'LB',
  'RB',
  'LWB',
  'RWB',
  'CDM',
  'CM',
  'LM',
  'RM',
  'CAM',
  'LW',
  'RW',
  'CF',
  'ST',
]

function isTacticalSetup(value: unknown): value is TacticalSetup {
  if (!value || typeof value !== 'object') return false
  const setup = value as TacticalSetup
  return (
    VALID_FORMATIONS.includes(setup.formation) &&
    VALID_STYLES.includes(setup.style) &&
    Array.isArray(setup.instructions) &&
    setup.instructions.every((instruction) => VALID_INSTRUCTIONS.includes(instruction)) &&
    Array.isArray(setup.lineup) &&
    setup.lineup.every(
      (entry) =>
        entry &&
        typeof entry === 'object' &&
        ((entry as { playerId?: string }).playerId || entry.player?.id) &&
        VALID_POSITIONS.includes(entry.position as PositionCode) &&
        (entry.slot === undefined ||
          (Number.isInteger(entry.slot) &&
            entry.slot >= 0 &&
            entry.slot < TACTICAL_ZONE_COUNT)),
    ) &&
    (setup.zoneLayoutVersion === undefined ||
      setup.zoneLayoutVersion === 2 ||
      setup.zoneLayoutVersion === TACTICAL_ZONE_LAYOUT_VERSION) &&
    Array.isArray(setup.substitutes)
  )
}

type LayoutFields = Pick<TacticalSetup, 'lineupCleared' | 'slotPositions' | 'zoneLayoutVersion'>

/** Copies only the optional layout fields that are set. */
function pickLayoutFields(source: LayoutFields): LayoutFields {
  return {
    ...(source.lineupCleared !== undefined ? { lineupCleared: source.lineupCleared } : {}),
    ...(source.slotPositions ? { slotPositions: source.slotPositions } : {}),
    ...(source.zoneLayoutVersion ? { zoneLayoutVersion: source.zoneLayoutVersion } : {}),
  }
}

export const useTacticsStore = defineStore('tactics', () => {
  const currentSetup = ref<TacticalSetup | null>(null)
  const savedSetups = ref<TacticalSetup[]>([])
  const isLoading = ref(false)
  const { activeDb } = useActiveDb()

  async function loadTactics(clubId?: string): Promise<void> {
    isLoading.value = true
    try {
      if (!clubId) {
        currentSetup.value = {
          formation: DEFAULT_FORMATION,
          style: 'balanced',
          instructions: [],
          lineup: [],
          substitutes: [],
        }
        return
      }

      // 1. Try Dexie first
      if (activeDb.value) {
        try {
          const record = await getClubTactics(activeDb.value, clubId)
          if (record) {
            const playersTable = activeDb.value.table<Player, string>('players')
            const allPlayers = await playersTable.where('clubId').equals(clubId).toArray()
            const playersById = new Map(allPlayers.map((p) => [p.id, p]))

            const hydratedLineup: LineupEntry[] = []
            for (const entry of record.lineup) {
              const p = playersById.get(entry.playerId)
              if (p) {
                hydratedLineup.push({
                  player: p,
                  playerId: p.id,
                  position: entry.position as PositionCode,
                  ...(entry.slot !== undefined ? { slot: entry.slot } : {}),
                })
              }
            }

            const hydratedSubs: Player[] = []
            for (const subId of record.substitutePlayerIds) {
              const p = playersById.get(subId)
              if (p) hydratedSubs.push(p)
            }

            currentSetup.value = {
              formation: record.formation,
              style: record.style,
              instructions: record.instructions,
              lineup: hydratedLineup,
              ...pickLayoutFields(record),
              substitutes: hydratedSubs,
              players: allPlayers,
            }
            return
          }
        } catch {
          // Fallback to localStorage if Dexie query fails
        }
      }

      // 2. Fallback to localStorage with safe try/catch
      const saved = localStorage.getItem(`eleven:tactics:${clubId}`)
      if (saved) {
        try {
          const parsed: unknown = JSON.parse(saved)
          if (isTacticalSetup(parsed)) {
            currentSetup.value = parsed
            return
          }
        } catch {
          // Corrupted localStorage entry ignored safely
        }
      }

      currentSetup.value = {
        formation: DEFAULT_FORMATION,
        style: 'balanced',
        instructions: [],
        lineup: [],
        substitutes: [],
      }
    } finally {
      isLoading.value = false
    }
  }

  function updateLineup(setup: TacticalSetup | LineupEntry[]): void {
    if (Array.isArray(setup)) {
      if (currentSetup.value) {
        currentSetup.value = {
          ...currentSetup.value,
          lineup: setup,
          ...(setup.length > 0 ? { lineupCleared: false } : {}),
        }
      } else {
        currentSetup.value = {
          formation: DEFAULT_FORMATION,
          style: 'balanced',
          instructions: [],
          lineup: setup,
          substitutes: [],
        }
      }
      return
    }
    currentSetup.value = setup
  }

  function setInstruction(instruction: TacticalInstruction, enabled: boolean): void {
    if (!currentSetup.value) return
    const instructions = new Set(currentSetup.value.instructions)
    if (enabled) instructions.add(instruction)
    else instructions.delete(instruction)
    currentSetup.value.instructions = [...instructions]
  }

  function setFormation(formation: string): void {
    if (currentSetup.value && VALID_FORMATIONS.includes(formation as TacticalSetup['formation'])) {
      currentSetup.value.formation = formation as TacticalSetup['formation']
    }
  }

  function setSlotPosition(slot: number, position: PositionCode): void {
    if (!currentSetup.value || !Number.isInteger(slot) || slot < 0 || slot >= TACTICAL_ZONE_COUNT)
      return
    if (!VALID_POSITIONS.includes(position)) return
    currentSetup.value.slotPositions = {
      ...currentSetup.value.slotPositions,
      [slot]: position,
    }
    currentSetup.value.lineup = currentSetup.value.lineup.map((entry, index) =>
      (entry.slot ?? index) === slot ? { ...entry, position } : entry,
    )
  }

  function setStyle(style: string): void {
    if (currentSetup.value && VALID_STYLES.includes(style as TacticalSetup['style'])) {
      currentSetup.value.style = style as TacticalSetup['style']
    }
  }

  async function saveSetup(clubId: string): Promise<void> {
    if (!currentSetup.value) throw new Error('No tactical setup to save')
    if (!clubId) throw new Error('No club selected')

    // Persist to Dexie storing only IDs to avoid stale Player snapshots
    if (activeDb.value) {
      try {
        const record: TacticsRecord = {
          id: clubId,
          clubId,
          formation: currentSetup.value.formation,
          style: currentSetup.value.style,
          instructions: currentSetup.value.instructions,
          lineup: currentSetup.value.lineup.map((entry, index) => ({
            playerId: entry.player?.id ?? entry.playerId ?? '',
            position: entry.position,
            slot: entry.slot ?? index,
          })),
          ...pickLayoutFields(currentSetup.value),
          substitutePlayerIds: currentSetup.value.substitutes.map(
            (s) => (typeof s === 'string' ? s : s.id),
          ),
          updatedAt: new Date().toISOString(),
        }
        // IndexedDB cannot clone Vue's reactive proxies, so store a plain copy
        await saveClubTactics(activeDb.value, JSON.parse(JSON.stringify(record)) as TacticsRecord)
      } catch (error) {
        // Continue to localStorage mirror
        console.error('Could not store tactics in the save database', error)
      }
    }

    // Mirror to localStorage for compatibility
    try {
      localStorage.setItem(`eleven:tactics:${clubId}`, JSON.stringify(currentSetup.value))
    } catch {
      // Ignore localStorage write quota error
    }
    savedSetups.value.push(JSON.parse(JSON.stringify(currentSetup.value)) as TacticalSetup)
  }

  return {
    currentSetup,
    savedSetups,
    isLoading,
    loadTactics,
    updateLineup,
    setInstruction,
    setFormation,
    setSlotPosition,
    setStyle,
    saveSetup,
  }
})
