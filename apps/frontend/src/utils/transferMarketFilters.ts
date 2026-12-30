import type { Player, PositionCode } from '@eleven/shared-types'
import { canSignPreContract } from '@eleven/simulation-engine'
import { countryIso2 } from './countries'
import { toMonthlyWage } from './gameText'
import { calculatePlayerOverall, primaryPosition } from './playerPositions'

/** Chosen in the club filter to see who has no club. */
export const FREE_AGENTS = '__free_agents__'

export interface TransferMarketFilters {
  query: string
  position: PositionCode | ''
  clubId: string
  /** Nationality of the player. */
  country: string
  /** Only who may already sign with another club. */
  endingContract: boolean
  minAge: number | null
  maxAge: number | null
  minOvr: number | null
  maxOvr: number | null
  minValue: number | null
  maxValue: number | null
  /** Of a month, as the screens show the wages. */
  minWage: number | null
  maxWage: number | null
}

export function createDefaultMarketFilters(): TransferMarketFilters {
  return {
    query: '',
    position: '',
    clubId: '',
    country: '',
    endingContract: false,
    minAge: null,
    maxAge: null,
    minOvr: null,
    maxOvr: null,
    minValue: null,
    maxValue: null,
    minWage: null,
    maxWage: null,
  }
}

export function hasActiveMarketFilters(filters: TransferMarketFilters): boolean {
  return Boolean(
    filters.query.trim() ||
      filters.position ||
      filters.clubId ||
      filters.country ||
      filters.endingContract ||
      filters.minAge !== null ||
      filters.maxAge !== null ||
      filters.minOvr !== null ||
      filters.maxOvr !== null ||
      filters.minValue !== null ||
      filters.maxValue !== null ||
      filters.minWage !== null ||
      filters.maxWage !== null,
  )
}

function isFiniteNumber(value: number | null | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

export function filterMarketPlayers(
  players: Player[],
  filters: TransferMarketFilters,
  currentDate = '',
): Player[] {
  // The same country may be written with two or three letters
  const country = filters.country ? (countryIso2(filters.country) ?? filters.country) : ''
  const normalizedQuery = filters.query.trim().toLowerCase()

  return players.filter((player) => {
    if (normalizedQuery && !player.name.toLowerCase().includes(normalizedQuery)) {
      return false
    }
    if (filters.position && primaryPosition(player) !== filters.position) {
      return false
    }
    const wantedClub = filters.clubId === FREE_AGENTS ? null : filters.clubId
    if (filters.clubId && player.clubId !== wantedClub) {
      return false
    }
    if (country && (countryIso2(player.nationality) ?? player.nationality) !== country) {
      return false
    }
    if (filters.endingContract && !canSignPreContract(player, '', currentDate)) return false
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
    const wage = toMonthlyWage(player.salary)
    if (isFiniteNumber(filters.minWage) && wage < filters.minWage) return false
    if (isFiniteNumber(filters.maxWage) && wage > filters.maxWage) return false
    return true
  })
}
