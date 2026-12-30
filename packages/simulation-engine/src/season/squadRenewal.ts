import type { Club, Player } from '@eleven/shared-types'
import { LAST_ACADEMY_AGE, MAX_YOUTH_PLAYERS } from '../constants'
import { getPlayerForm, ratingAboveUsual } from '../match/form'
import { calculateAbility, getMainPosition } from '../match/strength'
import { hashSeed } from '../transfer/dates'
import { developPlayer } from '../training/development'
import { withoutContractTerms } from '../transfer/terms'
import { withMarketValue } from '../transfer/valuation'
import { SeededRandom } from '../utils/rng'
import { createYouthPlayer, getYouthAcademyQuality } from '../youth/academy'
import { extraNewcomers } from '../youth/focus'

/** Chance of stopping at the end of the season, by age. Everyone stops at the last one. */
const RETIREMENT_CHANCE: Record<number, number> = {
  33: 0.04,
  34: 0.09,
  35: 0.18,
  36: 0.3,
  37: 0.45,
  38: 0.6,
  39: 0.75,
  40: 0.88,
}
const FIRST_RETIREMENT_AGE = 33
const LAST_AGE = 41
const KEEPER_YEARS = 3
const FORGOTTEN_RATE = 1.5
const IMPORTANT_RATE = 0.5

/** Nobody retires when the club would be left without enough players for a season. */
const MIN_SQUAD = 18
const MIN_KEEPERS = 2

const FULL_SQUAD = 40
const SMALL_SQUAD = 24
const NEWCOMERS = 2
const NEWCOMERS_OF_SMALL_SQUAD = 4
/** Large squads shrink this much a year. */
const EXTRA_LEAVERS = 2
const MIN_LEAVING_AGE = 21
/** The big clubs attract the best youngsters, which keeps the distance between clubs. */
const USUAL_REPUTATION = 85
const LEVELS_PER_REPUTATION = 0.15
const WEEKS_PER_YEAR = 52

/** How likely the player is to stop playing at the end of the season, from 0 to 1. */
export function getRetirementChance(player: Player): number {
  const isKeeper = getMainPosition(player) === 'GK'
  const age = isKeeper ? player.age - KEEPER_YEARS : player.age
  if (age < FIRST_RETIREMENT_AGE) return 0
  if (age >= LAST_AGE) return 1
  const { matches, played } = getPlayerForm(player)
  const isRegular = matches > 0 && played >= matches * 0.6
  const rate =
    isRegular && ratingAboveUsual(player) >= 0
      ? IMPORTANT_RATE
      : !player.clubId || (matches > 0 && played <= matches * 0.2)
        ? FORGOTTEN_RATE
        : 1
  return Math.min(1, RETIREMENT_CHANCE[age]! * rate)
}

export function retirePlayer(player: Player): Player {
  const retired: Player = { ...withoutContractTerms(player), clubId: null, retired: true }
  delete retired.loan
  delete retired.freeSince
  return retired
}

function bySquad(players: Player[]): Map<string, Player[]> {
  const squads = new Map<string, Player[]>()
  for (const player of players) {
    if (!player.clubId) continue
    const squad = squads.get(player.clubId) ?? []
    squad.push(player)
    squads.set(player.clubId, squad)
  }
  return squads
}

/** Nobody hired him since the start of the season that ended. */
function isForgotten(player: Player, year: number): boolean {
  return !player.clubId && Boolean(player.freeSince && player.freeSince < `${year - 1}-02-01`)
}

const isKeeper = (player: Player) => getMainPosition(player) === 'GK'

/** Ids of who stops playing now; the oldest go first when the club cannot lose everyone. */
export function pickRetirements(players: Player[], saveId: string, year: number): Set<string> {
  const retiring = new Set<string>()
  const squads = bySquad(players)
  const left = new Map(
    [...squads].map(([clubId, squad]) => [
      clubId,
      { players: squad.length, keepers: squad.filter(isKeeper).length },
    ]),
  )
  for (const player of [...players].sort((a, b) => b.age - a.age)) {
    // Players of imported databases may come incomplete
    if (!player.positions) continue
    // He already agreed to keep playing
    if (player.preContract) continue
    const chance = isForgotten(player, year) ? 1 : getRetirementChance(player)
    if (chance === 0) continue
    const roll = new SeededRandom(hashSeed(`${saveId}:${player.id}:retirement:${year}`)).next()
    if (roll >= chance) continue
    const squad = left.get(player.clubId ?? '')
    if (squad) {
      if (squad.players <= MIN_SQUAD) continue
      if (isKeeper(player) && squad.keepers <= MIN_KEEPERS) continue
      squad.players--
      if (isKeeper(player)) squad.keepers--
    }
    retiring.add(player.id)
  }
  return retiring
}

export interface SquadRenewal {
  newcomers: Player[]
  /** Players of too large squads who never made it and are let go. */
  leavers: Player[]
}

/**
 * Academy players that join a club of the computer: one for each who retired, in the same
 * position, and a few more, by how much the club bets on youth. Large squads let go of who has the least future and does not play.
 */
export function renewSquad(
  club: Club,
  squad: Player[],
  retired: Player[],
  saveId: string,
  year: number,
): SquadRenewal {
  const seed = hashSeed(`${saveId}:${club.id}:youth:${year}`)
  const quality = getYouthAcademyQuality(
    club.youthAcademy.level + (club.reputation - USUAL_REPUTATION) * LEVELS_PER_REPUTATION,
  )
  const usual = squad.length < SMALL_SQUAD ? NEWCOMERS_OF_SMALL_SQUAD : NEWCOMERS
  const count = Math.max(usual + extraNewcomers(club), retired.length)
  const keepers = squad.filter(isKeeper).length
  const newcomers = Array.from({ length: count }, (_, index) => {
    const replaced = retired[index]
    const position = replaced
      ? getMainPosition(replaced)
      : index === count - 1 && keepers < MIN_KEEPERS + 1
        ? 'GK'
        : undefined
    return createYouthPlayer(club.id, seed, index, quality, {
      countryCode: club.countryCode,
      position,
    })
  })

  const surplus = squad.length + count - FULL_SQUAD
  if (surplus <= 0) return { newcomers, leavers: [] }
  let spareKeepers = keepers - MIN_KEEPERS
  const leavers = squad
    .filter((player) => player.age >= MIN_LEAVING_AGE && player.positions && player.hidden)
    .filter((player) => !player.loan && getPlayerForm(player).played <= 2)
    .sort((a, b) => a.hidden.potential - b.hidden.potential || a.id.localeCompare(b.id))
    .filter((player) => !isKeeper(player) || spareKeepers-- > 0)
    .slice(0, Math.min(surplus, count + EXTRA_LEAVERS))
  return { newcomers, leavers }
}

export interface AcademyYear {
  staying: Player[]
  leaving: Player[]
}

/** A year in the academy: the youngsters grow, and who is too old and was not promoted leaves. */
export function ageAcademy(youth: Player[], club: Club, saveId: string, year: number): AcademyYear {
  const older = youth.map((player) => {
    let grown = player
    for (let week = 0; week < WEEKS_PER_YEAR; week++) {
      const date = new Date(Date.UTC(year, 0, 1 + week * 7)).toISOString()
      grown = developPlayer(grown, { saveId, date, club })
    }
    return withMarketValue({ ...grown, age: player.age + 1 })
  })
  return {
    staying: older.filter((player) => player.age <= LAST_ACADEMY_AGE).slice(0, MAX_YOUTH_PLAYERS),
    leaving: older.filter((player) => player.age > LAST_ACADEMY_AGE),
  }
}

/** The best known of a list, for the news. */
export function mostNotable(players: Player[], count: number): Player[] {
  return [...players].sort((a, b) => calculateAbility(b) - calculateAbility(a)).slice(0, count)
}
