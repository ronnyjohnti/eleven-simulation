import type { Club, Player, PositionCode, TransferRecord } from '@eleven/shared-types'
import { calculateAbility, getMainPosition } from '../match/strength'
import { SeededRandom } from '../utils/rng'
import {
  acceptContractTerms,
  getExpectedSalary,
  type ContractRenewalResult,
} from './contracts'
import { addCareerMonths, daysBetweenCareerDates, hashSeed } from './dates'

/** Who leaves a club wants a raise to join another, unless it is a big one. */
const RAISE_TO_JOIN = 1.2
const BIG_CLUB_REPUTATION = 80
/** Each month without a club lowers the demand, until this limit. */
const MONTHLY_DISCOUNT = 0.05
const MAX_DISCOUNT = 0.3

/** The clubs of the computer only move after this, so the manager has time to negotiate. */
const DAYS_BEFORE_AI_SIGNS = 14
const WEEKLY_SIGNING_CHANCE = 0.35
/** Up to this size a club also signs to complete the squad; then only who would be its best. */
const SHORT_SQUAD = 30
const WANTED_PER_POSITION = 2
const WEEKS_OF_WAGES_IN_CASH = 52
const AI_CONTRACT_YEARS = 2

export function isFreeAgent(player: Player): boolean {
  return !player.clubId && !player.retired
}

/** The weekly salary a player without a club asks to join this one. */
export function getFreeAgentDemand(player: Player, club: Club, currentDate: string): number {
  const months = player.freeSince
    ? Math.max(0, daysBetweenCareerDates(player.freeSince, currentDate)) / 30
    : 0
  const discount = Math.min(MAX_DISCOUNT, months * MONTHLY_DISCOUNT)
  const raise = club.reputation >= BIG_CLUB_REPUTATION ? 1 : RAISE_TO_JOIN
  return Math.max(1000, Math.round(getExpectedSalary(player, club) * raise * (1 - discount)))
}

export function evaluateFreeAgentOffer(
  player: Player,
  club: Club,
  offeredSalary: number,
  contractYears: number,
  currentDate: string,
): ContractRenewalResult {
  return acceptContractTerms(
    getFreeAgentDemand(player, club, currentDate),
    offeredSalary,
    contractYears,
    currentDate,
  )
}

/** The player already in the new club, under contract. */
export function joinClub(
  player: Player,
  clubId: string,
  salary: number,
  contractUntil: string,
): Player {
  const joined: Player = { ...player, clubId, salary: Math.round(salary), contractUntil }
  delete joined.freeSince
  return joined
}

export interface FreeAgentMarketInput {
  saveId: string
  managedClubId: string
  date: string
  clubs: Club[]
  players: Player[]
}

export interface FreeAgentSignings {
  players: Player[]
  clubs: Club[]
  records: TransferRecord[]
}

/**
 * A week of the clubs of the computer in the market of players without a club: the biggest club
 * that needs the player takes him.
 */
export function signFreeAgents(input: FreeAgentMarketInput): FreeAgentSignings {
  const { saveId, managedClubId, date, clubs, players } = input
  const signings: FreeAgentSignings = { players: [], clubs: [], records: [] }
  const available = players
    .filter((player) => isFreeAgent(player) && player.freeSince && player.positions?.length)
    .filter((player) => daysBetweenCareerDates(player.freeSince!, date) >= DAYS_BEFORE_AI_SIGNS)
    .map((player) => ({ player, ability: calculateAbility(player) }))
    .sort((a, b) => b.ability - a.ability || a.player.id.localeCompare(b.player.id))
  if (available.length === 0) return signings

  const squads = new Map<string, { size: number; abilities: Map<PositionCode, number[]> }>()
  for (const player of players) {
    if (!player.clubId || !player.positions?.length) continue
    const squad = squads.get(player.clubId) ?? { size: 0, abilities: new Map() }
    squad.size++
    const position = getMainPosition(player)
    const abilities = squad.abilities.get(position) ?? []
    squad.abilities.set(position, [...abilities, calculateAbility(player)])
    squads.set(player.clubId, squad)
  }
  const buyers = clubs
    .filter((club) => club.id !== managedClubId)
    .sort((a, b) => b.reputation - a.reputation || a.id.localeCompare(b.id))
  const busy = new Set<string>()

  for (const { player, ability } of available) {
    const rng = new SeededRandom(hashSeed(`${saveId}:${player.id}:free:${date}`))
    if (rng.next() >= WEEKLY_SIGNING_CHANCE) continue
    const position = getMainPosition(player)
    const club = buyers.find((buyer) => {
      const squad = squads.get(buyer.id)
      if (!squad || busy.has(buyer.id)) return false
      const wanted = squad.size < SHORT_SQUAD ? WANTED_PER_POSITION : 1
      const better = (squad.abilities.get(position) ?? []).filter((other) => other >= ability)
      return (
        better.length < wanted &&
        buyer.finances.balance >= getFreeAgentDemand(player, buyer, date) * WEEKS_OF_WAGES_IN_CASH
      )
    })
    if (!club) continue
    busy.add(club.id)
    signings.players.push(
      joinClub(
        player,
        club.id,
        getFreeAgentDemand(player, club, date),
        addCareerMonths(date, AI_CONTRACT_YEARS * 12),
      ),
    )
    signings.clubs.push({ ...club, playerIds: [...new Set([...club.playerIds, player.id])] })
    signings.records.push({
      id: `free_${player.id}_${date.slice(0, 10)}`,
      playerId: player.id,
      fromClubId: '',
      toClubId: club.id,
      type: 'permanent',
      fee: 0,
      date,
    })
  }
  return signings
}
