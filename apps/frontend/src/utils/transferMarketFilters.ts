import type { Player, PositionCode } from '@eleven/shared-types'
import { calculatePlayerOverall, primaryPosition } from './playerPositions'

export interface TransferMarketFilters {
  query: string
  position: PositionCode | ''
  clubId: string
  minAge: number | null
  maxAge: number | null
  minOvr: number | null
  maxOvr: number | null
  minValue: number | null
  maxValue: number | null
}

export function createDefaultMarketFilters(): TransferMarketFilters {
  return {
    query: '',
    position: '',
    clubId: '',
    minAge: null,
    maxAge: null,
    minOvr: null,
    maxOvr: null,
    minValue: null,
    maxValue: null,
  }
}

export function hasActiveMarketFilters(filters: TransferMarketFilters): boolean {
  return Boolean(
    filters.query.trim() ||
      filters.position ||
      filters.clubId ||
      filters.minAge !== null ||
      filters.maxAge !== null ||
      filters.minOvr !== null ||
      filters.maxOvr !== null ||
      filters.minValue !== null ||
      filters.maxValue !== null,
  )
}

function isFiniteNumber(value: number | null | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

export function filterMarketPlayers(
  players: Player[],
  filters: TransferMarketFilters,
): Player[] {
  const normalizedQuery = filters.query.trim().toLowerCase()

  return players.filter((player) => {
    if (normalizedQuery && !player.name.toLowerCase().includes(normalizedQuery)) {
      return false
    }
    if (filters.position && primaryPosition(player) !== filters.position) {
      return false
    }
    if (filters.clubId && player.clubId !== filters.clubId) {
      return false
    }
    if (isFiniteNumber(filters.minAge) && player.age < filters.minAge) {
      return false
    }
    if (isFiniteNumber(filters.maxAge) && player.age > filters.maxAge) {
      return false
    }
    if (isFiniteNumber(filters.minOvr) || isFiniteNumber(filters.maxOvr)) {
      const ovr = calculatePlayerOverall(player)
      if (isFiniteNumber(filters.minOvr) && ovr < filters.minOvr) {
        return false
      }
      if (isFiniteNumber(filters.maxOvr) && ovr > filters.maxOvr) {
        return false
      }
    }
    if (isFiniteNumber(filters.minValue) && player.value < filters.minValue) {
      return false
    }
    if (isFiniteNumber(filters.maxValue) && player.value > filters.maxValue) {
      return false
    }
    return true
  })
}
