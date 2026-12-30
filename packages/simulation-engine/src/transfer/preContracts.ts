import type { Club, InboxMessage, Player } from '@eleven/shared-types'
import { calculateAbility } from '../match/strength'
import { clubRef, localized, playerRef } from '../utils/localized'
import { SeededRandom } from '../utils/rng'
import { acceptContractTerms, type ContractRenewalResult } from './contracts'
import { addCareerMonths, hashSeed, toCareerDateKey } from './dates'
import { AI_CONTRACT_YEARS, createSquadFinder, getFreeAgentDemand } from './freeAgents'
import { ownerIdOf } from './loans'
import { clauseWageFactor } from './terms'

/** In the last months of the contract the player may already sign with another club. */
export const PRE_CONTRACT_MONTHS = 6
/** Nobody leaves a club for another one much smaller. */
const REPUTATION_MARGIN = 15
/** Chance, in a week, of a club of the computer looking at one of these players of the manager. */
const WEEKLY_CHANCE = 0.05

export const preContractOpensOn = ({ contractUntil }: Pick<Player, 'contractUntil'>): string =>
  addCareerMonths(contractUntil, -PRE_CONTRACT_MONTHS)

/** Whether the player is free to agree now on his next contract with the club. */
export function canSignPreContract(player: Player, clubId: string, date: string): boolean {
  const ownerId = ownerIdOf(player)
  if (!ownerId || ownerId === clubId || player.retired || player.preContract) return false
  if (!player.contractUntil) return false
  const today = toCareerDateKey(date)
  return today >= preContractOpensOn(player) && today <= toCareerDateKey(player.contractUntil)
}

/** The weekly wage he asks: he brings no fee, so he wants what a player without a club would. */
export const getPreContractDemand = (player: Player, club: Club, date: string): number =>
  getFreeAgentDemand(player, club, date)

/** The new contract begins when the one in progress ends. */
export function evaluatePreContract(
  player: Player,
  club: Club,
  currentClub: Pick<Club, 'reputation'> | undefined,
  terms: { salary: number; contractUntil: string; releaseClause?: number },
  date: string,
): ContractRenewalResult {
  if (currentClub && club.reputation < currentClub.reputation - REPUTATION_MARGIN) {
    return { accepted: false, reason: localized('transfers.reasons.notInterested') }
  }
  return acceptContractTerms(
    Math.round(
      getPreContractDemand(player, club, date) * clauseWageFactor(player, terms.releaseClause),
    ),
    terms.salary,
    terms.contractUntil,
    player.contractUntil,
  )
}

export interface PreContractsInput {
  saveId: string
  managedClubId: string
  date: string
  clubs: Club[]
  players: Player[]
  /** Players with a negotiation in progress. */
  unavailableIds: Set<string>
}

/** Clubs of the computer that agree with players of the manager whose contract is ending. */
export function planPreContracts(input: PreContractsInput): {
  players: Player[]
  messages: InboxMessage[]
} {
  const { managedClubId, date } = input
  const own = input.clubs.find(({ id }) => id === managedClubId)
  const wanted = input.players.filter(
    (player) =>
      ownerIdOf(player) === managedClubId &&
      player.positions?.length &&
      !input.unavailableIds.has(player.id) &&
      canSignPreContract(player, '', date) &&
      new SeededRandom(hashSeed(`${input.saveId}:${player.id}:pre:${date}`)).next() < WEEKLY_CHANCE,
  )
  if (!own || wanted.length === 0) return { players: [], messages: [] }

  const findClub = createSquadFinder(input)
  const signed = wanted.flatMap((player) => {
    const club = findClub(
      player,
      calculateAbility(player),
      ({ reputation }) => reputation >= own.reputation - REPUTATION_MARGIN,
    )
    if (!club) return []
    const preContract = {
      clubId: club.id,
      salary: getPreContractDemand(player, club, date),
      contractUntil: addCareerMonths(player.contractUntil, AI_CONTRACT_YEARS * 12),
      signedAt: toCareerDateKey(date),
    }
    const bound: Player = { ...player, preContract }
    delete bound.listedFor
    return [{ player: bound, club }]
  })
  return {
    players: signed.map(({ player }) => player),
    messages: signed.map(({ player, club }) => {
      const params = {
        player: playerRef(player),
        club: clubRef(club),
        date: { date: toCareerDateKey(player.contractUntil) },
      }
      return {
        id: `inbox_pre_contract_${player.id}_${toCareerDateKey(date)}`,
        clubId: managedClubId,
        date,
        category: 'transfer',
        text: {
          title: localized('news.preContractLost.title', params),
          subtitle: localized('news.preContractLost.subtitle', params),
          body: localized('news.preContractLost.body', params),
        },
        read: false,
        actionRoute: `/game/player/${player.id}`,
      }
    }),
  }
}
