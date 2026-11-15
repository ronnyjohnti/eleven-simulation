import { defineStore } from 'pinia'
import { ref } from 'vue'
import { TACTICAL_ZONE_COUNT, TACTICAL_ZONE_LAYOUT_VERSION } from '@eleven/shared-types'
import type {
  LineupEntry,
  PositionCode,
  TacticalInstruction,
  TacticalSetup,
} from '@eleven/shared-types'

const VALID_FORMATIONS: TacticalSetup['formation'][] = ['4-4-2', '4-3-3', '3-5-2', '5-4-1']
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
  const setup = value as Partial<TacticalSetup>
  return (
    typeof setup.formation === 'string' &&
    VALID_FORMATIONS.includes(setup.formation as TacticalSetup['formation']) &&
    typeof setup.style === 'string' &&
    VALID_STYLES.includes(setup.style as TacticalSetup['style']) &&
    Array.isArray(setup.instructions) &&
    setup.instructions.every((instruction) => VALID_INSTRUCTIONS.includes(instruction)) &&
    Array.isArray(setup.lineup) &&
    (setup.lineupCleared === undefined || typeof setup.lineupCleared === 'boolean') &&
    setup.lineup.every(
      (entry) =>
        entry &&
        typeof entry.playerId === 'string' &&
        typeof entry.position === 'string' &&
        (entry.slot === undefined ||
          (Number.isInteger(entry.slot) && entry.slot >= 0 && entry.slot < TACTICAL_ZONE_COUNT)) &&
        VALID_POSITIONS.includes(entry.position as PositionCode),
    ) &&
    (setup.slotPositions === undefined ||
      (typeof setup.slotPositions === 'object' &&
        setup.slotPositions !== null &&
        Object.entries(setup.slotPositions).every(
          ([slot, position]) =>
            Number.isInteger(Number(slot)) &&
            Number(slot) >= 0 &&
            Number(slot) < TACTICAL_ZONE_COUNT &&
            VALID_POSITIONS.includes(position),
        ))) &&
    (setup.zoneLayoutVersion === undefined ||
      setup.zoneLayoutVersion === 2 ||
      setup.zoneLayoutVersion === TACTICAL_ZONE_LAYOUT_VERSION) &&
    Array.isArray(setup.substitutes)
  )
}

export const useTacticsStore = defineStore('tactics', () => {
  const currentSetup = ref<TacticalSetup | null>(null)
  const savedSetups = ref<TacticalSetup[]>([])
  const isLoading = ref(false)

  async function loadTactics(clubId?: string): Promise<void> {
    isLoading.value = true
    try {
      const saved = clubId ? localStorage.getItem(`eleven:tactics:${clubId}`) : null
      if (saved) {
        const parsed: unknown = JSON.parse(saved)
        if (!isTacticalSetup(parsed)) {
          throw new Error(`Tactical setup for club "${clubId}" is invalid`)
        }
        currentSetup.value = parsed
      } else {
        currentSetup.value = {
          formation: '4-4-2',
          style: 'balanced',
          instructions: [],
          lineup: [],
          substitutes: [],
        }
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
          formation: '4-4-2',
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

  function saveSetup(clubId: string): void {
    if (!currentSetup.value) throw new Error('No tactical setup to save')
    if (!clubId) throw new Error('No club selected')
    localStorage.setItem(`eleven:tactics:${clubId}`, JSON.stringify(currentSetup.value))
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
