import type { Club, InboxMessage, Player } from '@eleven/shared-types'
import { calculateAbility, getMainPosition } from '../match/strength'
import { localized } from '../utils/localized'
import { SeededRandom } from '../utils/rng'
import { addCareerMonths, daysBetweenCareerDates, hashSeed, toCareerDateKey } from './dates'
import { fairWeeklyWage } from './wages'

/** The manager hears about a contract in the weeks that cross these limits. */
const WARNING_DAYS = [180, 60, 14]
/** Contracts that ended before the game looked at them get this long to be renewed. */
const LATE_MONTHS = 6

/** A club of the computer never lets go of players below these. */
const MIN_SQUAD = 22
const MIN_KEEPERS = 2
const USEFUL_PLAYERS = 25
const VETERAN_AGE = 33
const LEAVING_CHANCE = { surplus: 0.7, veteran: 0.35, useful: 0.06 }
const WAGE_CHANGE = { min: 0.8, max: 1.3 }

export interface ContractExpiriesInput {
  saveId: string
  managedClubId: string
  /** In a career of coach the directors take care of the contracts. */
  isManagedByHand: boolean
  /** The week goes from `currentDate` to `date`. */
  currentDate: string
  date: string
  clubs: Club[]
  players: Player[]
  /** Players on loan, whose contract is with another club. */
  borrowedIds: Set<string>
}

export interface ContractExpiries {
  players: Player[]
  clubs: Club[]
  messages: InboxMessage[]
}

const renewalYears = (age: number) => (age <= 23 ? 4 : age <= 29 ? 3 : age <= 32 ? 2 : 1)

function renewed(player: Player, club: Club, date: string): Player {
  const wage = fairWeeklyWage(player, club.countryCode) / Math.max(1, player.salary)
  const change = Math.min(WAGE_CHANGE.max, Math.max(WAGE_CHANGE.min, wage))
  const from = [toCareerDateKey(player.contractUntil), toCareerDateKey(date)].sort()[1]!
  return {
    ...player,
    salary: Math.round(player.salary * change),
    contractUntil: addCareerMonths(from, renewalYears(player.age) * 12),
  }
}

function released(player: Player, date: string): Player {
  const free: Player = { ...player, clubId: null, freeSince: date }
  delete free.listedFor
  delete free.loan
  return free
}

/** Who a club of the computer does not renew with. */
function pickLeavers(squad: Player[], ending: Player[], input: ContractExpiriesInput): Set<string> {
  const ranking = squad
    .map((player) => ({ id: player.id, ability: calculateAbility(player) }))
    .sort((a, b) => b.ability - a.ability || a.id.localeCompare(b.id))
    .map(({ id }) => id)
  const isKeeper = (player: Player) => getMainPosition(player) === 'GK'
  let spare = squad.length - MIN_SQUAD
  let spareKeepers = squad.filter(isKeeper).length - MIN_KEEPERS
  const leaving = new Set<string>()
  for (const player of [...ending].sort((a, b) => ranking.indexOf(b.id) - ranking.indexOf(a.id))) {
    if (spare <= 0) break
    if (isKeeper(player) && spareKeepers <= 0) continue
    const chance =
      ranking.indexOf(player.id) >= USEFUL_PLAYERS
        ? LEAVING_CHANCE.surplus
        : player.age >= VETERAN_AGE
          ? LEAVING_CHANCE.veteran
          : LEAVING_CHANCE.useful
    const seed = hashSeed(`${input.saveId}:${player.id}:contract:${player.contractUntil}`)
    if (new SeededRandom(seed).next() >= chance) continue
    leaving.add(player.id)
    spare--
    if (isKeeper(player)) spareKeepers--
  }
  return leaving
}

/**
 * Contracts that end in the week. The clubs of the computer renew with who they need; the manager
 * loses who did not sign a new one, after some warnings.
 */
export function planContractExpiries(input: ContractExpiriesInput): ContractExpiries {
  const { managedClubId, date } = input
  const today = toCareerDateKey(date)
  const weekStart = toCareerDateKey(input.currentDate)
  const changed = new Map<string, Player>()
  const leavers = new Map<string, Set<string>>()
  const squads = new Map<string, Player[]>()
  const ending = new Map<string, Player[]>()
  const push = (map: Map<string, Player[]>, player: Player) => {
    const list = map.get(player.clubId!)
    if (list) list.push(player)
    else map.set(player.clubId!, [player])
  }
  for (const player of input.players) {
    if (!player.clubId || player.retired || !player.positions?.length) continue
    push(squads, player)
    if (!player.contractUntil || input.borrowedIds.has(player.id)) continue
    if (toCareerDateKey(player.contractUntil) < today) push(ending, player)
  }

  const clubs = new Map(input.clubs.map((club) => [club.id, club]))
  for (const [clubId, players] of ending) {
    const club = clubs.get(clubId)
    if (!club) continue
    const byHand = clubId === managedClubId && input.isManagedByHand
    const isLate = (player: Player) => toCareerDateKey(player.contractUntil) < weekStart
    const leaving = byHand
      ? new Set(players.filter((player) => !isLate(player)).map(({ id }) => id))
      : pickLeavers(squads.get(clubId) ?? [], players, input)
    for (const player of players) {
      changed.set(
        player.id,
        leaving.has(player.id)
          ? released(player, date)
          : byHand
            ? { ...player, contractUntil: addCareerMonths(today, LATE_MONTHS) }
            : renewed(player, club, date),
      )
    }
    if (leaving.size > 0) leavers.set(clubId, leaving)
  }

  const messages: InboxMessage[] = []
  const names = (players: Player[]) =>
    players.map((player) => player.displayName ?? player.name).join(', ')
  const tell = (key: 'contractsEnding' | 'contractsEnded', id: string, players: Player[]) => {
    if (players.length === 0) return
    messages.push({
      id: `inbox_${key}_${id}_${today}`,
      clubId: managedClubId,
      date,
      category: 'transfer',
      text: {
        title: localized(`news.${key}.title`, { count: players.length }),
        subtitle: localized(`news.${key}.subtitle`, { players: names(players) }),
        body: localized(`news.${key}.body`, { players: names(players) }),
      },
      read: false,
      actionRoute: '/game/squad',
    })
  }
  const own = squads.get(managedClubId) ?? []
  tell(
    'contractsEnded',
    'left',
    own.filter(({ id }) => leavers.get(managedClubId)?.has(id)),
  )
  if (input.isManagedByHand) {
    const crossing = own
      .map((player) => changed.get(player.id) ?? player)
      .filter((player) => {
        if (!player.clubId || !player.contractUntil || input.borrowedIds.has(player.id)) return false
        const left = daysBetweenCareerDates(today, player.contractUntil)
        const before = changed.has(player.id)
          ? Number.POSITIVE_INFINITY
          : daysBetweenCareerDates(weekStart, player.contractUntil)
        return left >= 0 && WARNING_DAYS.some((limit) => left <= limit && before > limit)
      })
    tell('contractsEnding', 'soon', crossing)
  }

  return {
    players: [...changed.values()],
    clubs: [...leavers].flatMap(([clubId, ids]) => {
      const club = clubs.get(clubId)
      return club ? [{ ...club, playerIds: club.playerIds.filter((id) => !ids.has(id)) }] : []
    }),
    messages,
  }
}
