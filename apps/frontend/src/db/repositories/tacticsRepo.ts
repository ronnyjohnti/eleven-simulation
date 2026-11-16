import type Dexie from 'dexie'
import type {
  Formation,
  PositionCode,
  TacticalInstruction,
  TacticalStyle,
} from '@eleven/shared-types'

export interface TacticsRecord {
  id: string // clubId
  clubId: string
  formation: Formation
  style: TacticalStyle
  instructions: TacticalInstruction[]
  lineup: Array<{
    playerId: string
    position: PositionCode | string
    slot?: number
  }>
  lineupCleared?: boolean
  slotPositions?: Record<number, PositionCode>
  zoneLayoutVersion?: 2 | 3
  substitutePlayerIds: string[]
  updatedAt: string
}

export async function getClubTactics(
  db: Dexie,
  clubId: string,
): Promise<TacticsRecord | undefined> {
  const table = db.table<TacticsRecord, string>('tactics')
  return table.get(clubId)
}

export async function saveClubTactics(
  db: Dexie,
  record: TacticsRecord,
): Promise<void> {
  const table = db.table<TacticsRecord, string>('tactics')
  await table.put(record)
}
