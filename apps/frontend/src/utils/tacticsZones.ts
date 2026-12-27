import {
  GOALKEEPER_ZONE_SLOT,
  TACTICAL_ZONE_LAYOUT_VERSION,
} from '@eleven/shared-types'
import type {
  Formation,
  LineupEntry,
  Player,
  PositionCode,
  TacticalSetup,
} from '@eleven/shared-types'
import { calculatePlayerOverall, primaryPosition } from '@/utils/playerPositions'

export interface TacticalSlot {
  x: number
  y: number
  positions: PositionCode[]
}

export interface FieldZone extends TacticalSlot {
  slot: number
  isGoalkeeper?: boolean
}

export const TACTICAL_FORMATIONS: Formation[] = ['4-4-2', '4-3-3', '3-5-2', '5-4-1']

const zone = (x: number, y: number, ...positions: PositionCode[]): TacticalSlot => ({
  x,
  y,
  positions,
})

export const FORMATION_SLOTS: Record<Formation, TacticalSlot[]> = {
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

const FIELD_COLUMN_X = [12, 31, 50, 69, 88]
const FIELD_ROW_Y = [12, 28, 48, 66, 80]
const FIELD_ZONE_POSITIONS: PositionCode[][][] = [
  [['LW'], ['CF', 'ST'], ['CF', 'ST'], ['CF', 'ST'], ['RW']],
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
  [['LB', 'LWB'], ['CB'], ['CB'], ['CB'], ['RB', 'RWB']],
]

export const FIELD_ZONES: FieldZone[] = [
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

export function overallRating(player: Player): number {
  return calculatePlayerOverall(player)
}

export function isGoalkeeper(player: Player): boolean {
  return primaryPosition(player) === 'GK'
}

export function primaryPositionCode(player: Player): PositionCode | undefined {
  return primaryPosition(player)
}

export function bestPositionAffinity(player: Player, positions: PositionCode[]): number {
  return Math.max(
    0,
    ...player.positions
      .filter((position) => positions.includes(position.code))
      .map((position) => position.familiarity),
  )
}

export function bestPositionFor(player: Player, positions: PositionCode[]): PositionCode {
  return (
    player.positions
      .filter((position) => positions.includes(position.code))
      .sort((a, b) => b.familiarity - a.familiarity)[0]?.code ??
    positions[0] ??
    primaryPositionCode(player) ??
    'CM'
  )
}

export function findNearestZone(
  position: PositionCode,
  point: Pick<TacticalSlot, 'x' | 'y'>,
  occupiedZones: Set<number>,
): FieldZone | undefined {
  const availableZones = FIELD_ZONES.filter((z) => !occupiedZones.has(z.slot))
  const compatibleZones = availableZones.filter((z) => z.positions.includes(position))
  return (compatibleZones.length > 0 ? compatibleZones : availableZones).reduce<
    FieldZone | undefined
  >((nearest, z) => {
    if (!nearest) return z
    const zoneDistance = (z.x - point.x) ** 2 + (z.y - point.y) ** 2
    const nearestDistance = (nearest.x - point.x) ** 2 + (nearest.y - point.y) ** 2
    return zoneDistance < nearestDistance ? z : nearest
  }, undefined)
}

function assignPlayersToFormationSlots(
  outfieldPlayers: Player[],
  targetSlots: TacticalSlot[],
  occupiedZones: Set<number>,
  errorMessage: string,
): LineupEntry[] {
  const pool = [...outfieldPlayers]
  const entries: LineupEntry[] = []

  for (const target of targetSlots) {
    const candidateIndex = pool.reduce((bestIndex, player, index) => {
      if (bestIndex < 0) return index
      const bestPlayer = pool[bestIndex]
      if (!bestPlayer) return index
      const candidateAffinity = bestPositionAffinity(player, target.positions)
      const bestAffinity = bestPositionAffinity(bestPlayer, target.positions)
      return candidateAffinity > bestAffinity ||
        (candidateAffinity === bestAffinity && overallRating(player) > overallRating(bestPlayer))
        ? index
        : bestIndex
    }, -1)

    if (candidateIndex < 0) break
    const player = pool.splice(candidateIndex, 1)[0]
    if (!player) continue

    const position = bestPositionFor(player, target.positions)
    const targetZone = findNearestZone(position, target, occupiedZones)
    if (!targetZone) {
      if (errorMessage) throw new Error(errorMessage)
      continue
    }
    occupiedZones.add(targetZone.slot)
    entries.push({
      playerId: player.id,
      position: targetZone.positions.includes(position)
        ? position
        : (targetZone.positions[0] ?? 'CM'),
      slot: targetZone.slot,
    })
  }

  return entries
}

export function formationSlots(formation: Formation): TacticalSlot[] {
  return FORMATION_SLOTS[formation] ?? FORMATION_SLOTS['4-4-2'] ?? []
}

/** Puts another player in a lineup spot, dropping the hydrated player it carried. */
export function assignPlayerToEntry(entry: LineupEntry, playerId: string): LineupEntry {
  const next: LineupEntry = { ...entry, playerId }
  delete next.player
  return next
}

export function buildAutoPickSetup(
  setup: TacticalSetup,
  players: Player[],
  formation: Formation,
): TacticalSetup | null {
  const available = [...players]
    .filter(
      (p) =>
        (p.injuryMatchesRemaining ?? 0) === 0 && (p.suspensionMatchesRemaining ?? 0) === 0,
    )
    .sort((a, b) => {
      const scoreA = overallRating(a) * ((a.fitness ?? 100) / 100)
      const scoreB = overallRating(b) * ((b.fitness ?? 100) / 100)
      return scoreB - scoreA
    })

  const goalkeeper = available.find(isGoalkeeper)
  if (!goalkeeper) return null

  const outfieldPlayers = available.filter((p) => p.id !== goalkeeper.id && !isGoalkeeper(p))
  const occupiedZones = new Set<number>([GOALKEEPER_ZONE_SLOT])
  const lineup: LineupEntry[] = [
    { playerId: goalkeeper.id, position: 'GK', slot: GOALKEEPER_ZONE_SLOT },
    ...assignPlayersToFormationSlots(
      outfieldPlayers,
      formationSlots(formation).slice(1),
      occupiedZones,
      '',
    ),
  ]

  const usedPlayerIds = new Set(lineup.map((l) => l.playerId))
  const remaining = available.filter((p) => !usedPlayerIds.has(p.id))
  const backupGk = remaining.find(isGoalkeeper)
  const remainingOutfield = remaining.filter((p) => p.id !== backupGk?.id)
  const substitutes: string[] = []
  if (backupGk) substitutes.push(backupGk.id)
  for (const sub of remainingOutfield.slice(0, 7 - substitutes.length)) {
    substitutes.push(sub.id)
  }

  return {
    ...setup,
    lineup,
    substitutes,
    lineupCleared: false,
    slotPositions: {},
    zoneLayoutVersion: TACTICAL_ZONE_LAYOUT_VERSION,
  }
}

export function buildDefaultLineupSetup(
  setup: TacticalSetup,
  players: Player[],
  formation: Formation,
  gkRequiredMessage: string,
): TacticalSetup {
  const available = [...players].sort((a, b) => overallRating(b) - overallRating(a))
  const goalkeeper = available.find(isGoalkeeper)
  if (!goalkeeper) throw new Error(gkRequiredMessage)
  const starters = [
    goalkeeper,
    ...available.filter((player) => player.id !== goalkeeper.id),
  ].slice(0, 11)

  const occupiedZones = new Set<number>()
  const lineup = starters.map((player, index): LineupEntry => {
    const templateSlot = formationSlots(formation)[index]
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

  return {
    ...setup,
    lineup,
    lineupCleared: false,
    slotPositions: {},
    zoneLayoutVersion: TACTICAL_ZONE_LAYOUT_VERSION,
  }
}

export function buildFormationSetup(
  setup: TacticalSetup,
  players: Player[],
  formation: Formation,
): { setup: TacticalSetup; goalkeeperId: string } | null {
  const goalkeeper = setup.lineup
    .map((entry) => players.find((player) => player.id === entry.playerId))
    .find((player): player is Player => Boolean(player && isGoalkeeper(player)))
  if (!goalkeeper) return null

  const outfieldPlayers = setup.lineup
    .map((entry) => players.find((player) => player.id === entry.playerId))
    .filter((player): player is Player => Boolean(player && !isGoalkeeper(player)))
  const occupiedZones = new Set<number>([GOALKEEPER_ZONE_SLOT])
  const lineup: LineupEntry[] = [
    { playerId: goalkeeper.id, position: 'GK', slot: GOALKEEPER_ZONE_SLOT },
    ...assignPlayersToFormationSlots(
      outfieldPlayers,
      formationSlots(formation).slice(1).slice(0, outfieldPlayers.length),
      occupiedZones,
      'Não há quadrantes disponíveis para a formação escolhida',
    ),
  ]

  return {
    setup: {
      ...setup,
      formation,
      lineup,
      slotPositions: {},
    },
    goalkeeperId: goalkeeper.id,
  }
}

export function migrateLegacySetupData(setup: TacticalSetup): TacticalSetup {
  const legacyFormation = formationSlots(setup.formation)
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
    if (mappedSlot !== undefined && FIELD_ZONES[mappedSlot]?.positions.includes(position)) {
      slotPositions[mappedSlot] = position
      continue
    }
    const point = legacyFormation[oldSlot] ?? { x: 50, y: 50, positions: [] }
    const claimedZones = new Set([...occupiedZones, ...Object.keys(slotPositions).map(Number)])
    const targetZone = findNearestZone(position, point, claimedZones)
    if (targetZone) slotPositions[targetZone.slot] = position
  }

  return {
    ...setup,
    lineup,
    slotPositions,
    zoneLayoutVersion: TACTICAL_ZONE_LAYOUT_VERSION,
  }
}

export function migrateFieldZoneSetupData(setup: TacticalSetup, players: Player[]): TacticalSetup {
  const goalkeeper = players.find(isGoalkeeper)
  const occupiedZones = new Set<number>()
  const lineup = setup.lineup.map((entry, index) => {
    const player = players.find((candidate) => candidate.id === entry.playerId)
    if (player?.id === goalkeeper?.id) {
      occupiedZones.add(GOALKEEPER_ZONE_SLOT)
      return { ...entry, position: 'GK', slot: GOALKEEPER_ZONE_SLOT }
    }

    let slot = entry.slot ?? index
    if (slot === GOALKEEPER_ZONE_SLOT || !FIELD_ZONES[slot] || occupiedZones.has(slot)) {
      const replacement = FIELD_ZONES.find(
        (z) => !z.isGoalkeeper && !occupiedZones.has(z.slot),
      )
      if (!replacement) throw new Error('Não há zonas disponíveis para migrar a escalação salva')
      slot = replacement.slot
    }
    occupiedZones.add(slot)
    const z = FIELD_ZONES[slot]
    return {
      ...entry,
      slot,
      position:
        z?.positions.includes(entry.position as PositionCode) === true
          ? entry.position
          : (z?.positions[0] ?? 'CM'),
    }
  })

  const slotPositions: Record<number, PositionCode> = {}
  for (const [slot, position] of Object.entries(setup.slotPositions ?? {})) {
    const numericSlot = Number(slot)
    if (
      numericSlot !== GOALKEEPER_ZONE_SLOT &&
      FIELD_ZONES[numericSlot]?.positions.includes(position)
    ) {
      slotPositions[numericSlot] = position
    }
  }
  return {
    ...setup,
    lineup,
    slotPositions,
    zoneLayoutVersion: TACTICAL_ZONE_LAYOUT_VERSION,
  }
}

export function normalizeCurrentSetupData(setup: TacticalSetup): TacticalSetup {
  const occupiedZones = new Set<number>()
  const lineup = setup.lineup.map((entry, index) => {
    let slot = entry.slot ?? index
    if (!FIELD_ZONES[slot] || occupiedZones.has(slot)) {
      const replacement = FIELD_ZONES.find((z) => !occupiedZones.has(z.slot))
      if (!replacement) throw new Error('Não há zonas disponíveis para normalizar a escalação')
      slot = replacement.slot
    }
    occupiedZones.add(slot)
    const z = FIELD_ZONES[slot]
    return {
      ...entry,
      slot,
      position:
        z?.positions.includes(entry.position as PositionCode) === true
          ? entry.position
          : (z?.positions[0] ?? 'CM'),
    }
  })
  const slotPositions: Record<number, PositionCode> = {}
  for (const [slot, position] of Object.entries(setup.slotPositions ?? {})) {
    if (FIELD_ZONES[Number(slot)]?.positions.includes(position)) {
      slotPositions[Number(slot)] = position
    }
  }
  return {
    ...setup,
    lineup,
    slotPositions,
    zoneLayoutVersion: TACTICAL_ZONE_LAYOUT_VERSION,
  }
}

export function ensureGoalkeeperInLineupData(
  setup: TacticalSetup,
  players: Player[],
): LineupEntry[] | null {
  if (setup.lineupCleared) return null
  const goalkeeper = players.find(isGoalkeeper)
  if (!goalkeeper) throw new Error('O elenco precisa ter ao menos um goleiro para montar a tática')

  const lineup = setup.lineup.map((entry) => ({ ...entry }))
  const goalkeeperIndex = lineup.findIndex((entry) => entry.playerId === goalkeeper.id)
  const goalkeeperOccupantIndex = lineup.findIndex((entry) => entry.slot === GOALKEEPER_ZONE_SLOT)
  if (goalkeeperIndex >= 0) {
    if (goalkeeperOccupantIndex >= 0 && goalkeeperOccupantIndex !== goalkeeperIndex) {
      const occupant = lineup[goalkeeperOccupantIndex]
      const replacementZone = FIELD_ZONES.find(
        (z) => !z.isGoalkeeper && !lineup.some((entry) => entry.slot === z.slot),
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
  } else {
    if (goalkeeperOccupantIndex >= 0) lineup.splice(goalkeeperOccupantIndex, 1)
    if (lineup.length >= 11) lineup.pop()
    lineup.push({
      playerId: goalkeeper.id,
      position: 'GK',
      slot: GOALKEEPER_ZONE_SLOT,
    })
  }
  return lineup
}
