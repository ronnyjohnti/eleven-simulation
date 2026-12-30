import type { Club, Player, PositionCode, TransferRecord } from '@eleven/shared-types'
import { calculateAbility, getMainPosition } from '../match/strength'
import { isForeigner, type ForeignerRule } from '../match/foreigners'
import { SeededRandom } from '../utils/rng'
import { valueOfFuture } from '../youth/focus'
import { installmentYear } from './budget'
import { addCareerMonths, daysBetweenCareerDates, hashSeed, toCareerDateKey } from './dates'
import { withoutContractTerms } from './terms'
import { fairWeeklyWage } from './wages'

/** Chance, in a week with the window open, of a club of ordinary ambition looking for a player. */
const WEEKLY_CHANCE = 0.3
const ORDINARY_AGGRESSION = 70

/** From this size on a club only buys who would start, and is in a hurry to sell the others. */
const FULL_SQUAD = 30
const MAX_SQUAD = 40
const MIN_SQUAD = 21
/** Nobody moves again before this. */
const MIN_DAYS_AT_CLUB = 700
const MAX_AGE_TO_BUY = 33

/** Parts of the squad, with how many play in each one and how many a club wants to have. */
const GROUPS: { positions: PositionCode[]; starters: number; wanted: number }[] = [
  { positions: ['GK'], starters: 1, wanted: 3 },
  { positions: ['CB'], starters: 2, wanted: 4 },
  { positions: ['LB', 'LWB'], starters: 1, wanted: 2 },
  { positions: ['RB', 'RWB'], starters: 1, wanted: 2 },
  { positions: ['CDM', 'CM'], starters: 2, wanted: 5 },
  { positions: ['CAM', 'LM', 'RM', 'LW', 'RW'], starters: 3, wanted: 6 },
  { positions: ['CF', 'ST'], starters: 1, wanted: 3 },
]
const GROUP_OF = new Map(
  GROUPS.flatMap(({ positions }, index) => positions.map((position) => [position, index])),
)

/** Points of ability that each missing player of a part weighs in the choice of what to buy. */
const MISSING_PLAYER = 4
/** How far from the level of the team who comes to the bench may be. */
const BENCH_MARGIN = 6
/** Above the level of the team by more than this, the player looks for a bigger club. */
const AMBITION_MARGIN = 8
/**
 * The best of a team only leave for a bigger club, the other starters for one about as big, and
 * who does not play accepts a smaller one: how much smaller, by the place in the squad.
 */
const REPUTATION_MARGINS = [
  { until: 5, margin: -2 },
  { until: 14, margin: 2 },
]
const BENCH_REPUTATION_MARGIN = 20
/** Nobody accepts a country that pays much less than what he earns. */
const MIN_WAGE_SHARE = 0.85
const USEFUL_PLAYERS = 25

const STAR_PRICE = 1.3
const MIN_PRICE = 0.9
const PRICE_RANGE = 0.3
const SURPLUS_PRICE = 0.8
const LAST_MONTHS_PRICE = 0.5
const LAST_YEAR_PRICE = 0.75
const MIN_FEE = 10_000
/** A club never spends all of its cash, and has to pay the wages too. */
const CASH_SHARE = 0.8
const WEEKS_OF_WAGES_IN_CASH = 26
const MIN_RAISE = 1.05
/** Part of a sale that goes back to the budget of the year. */
const REINVESTED = 0.7

export interface ClubMarketInput {
  saveId: string
  managedClubId: string
  date: string
  clubs: Club[]
  players: Player[]
  /** Players that are on loan, in a negotiation or bound by a clause. */
  unavailableIds: Set<string>
  /** Whether the transfer window of the club is open. */
  canRegister: (club: Club) => boolean
  /** The limit of foreigners of the league of the club, when it has one. */
  foreignerRuleOf?: (club: Club) => ForeignerRule | undefined
}

export interface ClubDeal {
  player: Player
  record: TransferRecord
}

export interface ClubMarket {
  deals: ClubDeal[]
  clubs: Club[]
}

interface Listed {
  player: Player
  ability: number
  group: number
}

interface Squad {
  players: Listed[]
  /** Average ability of the starters. */
  level: number
}

function describeSquad(players: Listed[]): Squad {
  const sorted = [...players].sort((a, b) => b.ability - a.ability)
  const starters = GROUPS.flatMap((group, index) =>
    sorted.filter((item) => item.group === index).slice(0, group.starters),
  )
  const total = starters.reduce((sum, { ability }) => sum + ability, 0)
  return { players: sorted, level: starters.length > 0 ? total / starters.length : 0 }
}

/** The part of the squad that most needs someone, and the least that he has to be. */
function findNeed(squad: Squad, rng: SeededRandom): { group: number; minAbility: number } {
  const needs = GROUPS.map(({ starters, wanted }, group) => {
    const own = squad.players.filter((item) => item.group === group)
    const weakest = own[starters - 1]?.ability ?? 0
    const missing = squad.players.length < FULL_SQUAD ? Math.max(0, wanted - own.length) : 0
    return {
      group,
      minAbility:
        missing > 0 ? Math.min(weakest + 1, squad.level - BENCH_MARGIN) : weakest + 1,
      weight: Math.min(BENCH_MARGIN * 2, squad.level - weakest) + missing * MISSING_PLAYER + rng.next() * 4,
    }
  })
  return needs.reduce((best, need) => (need.weight > best.weight ? need : best))
}

function askingPrice(item: Listed, squad: Squad, today: string, rng: SeededRandom): number {
  const { player } = item
  const rank = squad.players.indexOf(item)
  const role = rank < 11 ? STAR_PRICE : rank >= USEFUL_PLAYERS ? SURPLUS_PRICE : 1
  const daysLeft = daysBetweenCareerDates(today, player.contractUntil)
  const contract = daysLeft < 183 ? LAST_MONTHS_PRICE : daysLeft < 365 ? LAST_YEAR_PRICE : 1
  const price = (MIN_PRICE + rng.next() * PRICE_RANGE) * role * contract
  return Math.max(MIN_FEE, Math.round(player.value * price))
}

const contractYears = (age: number) => (age <= 24 ? 5 : age <= 28 ? 4 : age <= 31 ? 3 : 2)

/**
 * A week of deals between clubs of the computer. Each club looks for who improves the weakest part
 * of its team, within its money, and sells only who it can replace.
 */
export function planClubMarket(input: ClubMarketInput): ClubMarket {
  const { managedClubId, saveId, unavailableIds } = input
  const today = toCareerDateKey(input.date)
  const year = installmentYear({ dueDate: today })
  const buyers = input.clubs
    .filter((club) => club.id !== managedClubId && input.canRegister(club))
    .map((club) => ({ club, rng: new SeededRandom(hashSeed(`${saveId}:${club.id}:market:${today}`)) }))
    .filter(
      ({ club, rng }) =>
        rng.next() < (WEEKLY_CHANCE * club.aiProfile.spendingAggression) / ORDINARY_AGGRESSION,
    )
  if (buyers.length === 0) return { deals: [], clubs: [] }

  const bySquad = new Map<string, Listed[]>()
  const market: Listed[][] = GROUPS.map(() => [])
  for (const player of input.players) {
    if (!player.clubId || !player.positions?.length) continue
    const group = GROUP_OF.get(getMainPosition(player)) ?? 4
    const item = { player, group, ability: calculateAbility(player) }
    const squad = bySquad.get(player.clubId)
    if (squad) squad.push(item)
    else bySquad.set(player.clubId, [item])
    if (player.clubId === managedClubId || player.age > MAX_AGE_TO_BUY) continue
    if (unavailableIds.has(player.id) || player.loan || player.preContract) continue
    if (player.joinedAt && daysBetweenCareerDates(player.joinedAt, today) < MIN_DAYS_AT_CLUB) continue
    market[group]!.push(item)
  }
  for (const items of market) items.sort((a, b) => b.ability - a.ability)
  const squads = new Map([...bySquad].map(([id, players]) => [id, describeSquad(players)]))
  const clubs = new Map(input.clubs.map((club) => [club.id, club]))
  const changed = new Set<string>()
  const moved = new Set<string>()
  const deals: ClubDeal[] = []

  // The order changes every week, so the same club does not always choose first
  buyers.sort((a, b) => hashSeed(`${a.club.id}:${today}`) - hashSeed(`${b.club.id}:${today}`))
  for (const { club, rng } of buyers) {
    const buyer = clubs.get(club.id)!
    const squad = squads.get(buyer.id)
    if (!squad || squad.players.length >= MAX_SQUAD) continue
    const budget =
      buyer.finances.transferBudget -
      (buyer.finances.signings?.year === year ? buyer.finances.signings.amount : 0)
    const money = Math.min(budget, buyer.finances.balance * CASH_SHARE)
    if (money < MIN_FEE) continue
    const { group, minAbility } = findNeed(squad, rng)
    const rule = input.foreignerRuleOf?.(buyer)
    const isFullOfForeigners =
      rule !== undefined &&
      squad.players.filter(({ player }) => isForeigner(player, rule.countryCode)).length >=
        rule.limit

    let best: { item: Listed; seller: Club; fee: number; salary: number; score: number } | undefined
    for (const item of market[group]!) {
      const { player, ability } = item
      if (ability < minAbility) break
      if (ability > squad.level + AMBITION_MARGIN || moved.has(player.id)) continue
      if (isFullOfForeigners && isForeigner(player, rule.countryCode)) continue
      const seller = clubs.get(player.clubId!)
      if (!seller || seller.id === buyer.id) continue
      // Cheaper than the full price of the sale, which needs the squad of the seller
      if (player.value * MIN_PRICE * LAST_MONTHS_PRICE > money) continue
      const rest = squads.get(seller.id)!
      if (rest.players.length <= MIN_SQUAD) continue
      const mates = rest.players.filter((mate) => mate.group === group).length
      if (mates <= GROUPS[group]!.starters + 1) continue
      const rank = rest.players.indexOf(item)
      const margin =
        REPUTATION_MARGINS.find(({ until }) => rank < until)?.margin ?? BENCH_REPUTATION_MARGIN
      if (buyer.reputation < seller.reputation - margin) continue

      const fee = askingPrice(item, rest, today, rng)
      if (fee > money) continue
      const wage = fairWeeklyWage(player, buyer.countryCode)
      if (wage < player.salary * MIN_WAGE_SHARE) continue
      const salary = Math.round(Math.max(player.salary * MIN_RAISE, wage))
      if (buyer.finances.balance < fee + salary * WEEKS_OF_WAGES_IN_CASH) continue
      const promise = Math.min(6, Math.max(0, player.hidden.potential - ability) * 0.4)
      const future = valueOfFuture(buyer, player.age, promise)
      const score = ability + future - (fee / money) * 3 + rng.next() * 4
      if (!best || score > best.score) best = { item, seller, fee, salary, score }
    }
    if (!best) continue

    const { item, seller, fee, salary } = best
    const player: Player = {
      ...withoutContractTerms(item.player),
      clubId: buyer.id,
      salary,
      contractUntil: addCareerMonths(today, contractYears(item.player.age) * 12),
      joinedAt: today,
    }
    delete player.shirtNumber
    moved.add(player.id)
    const signed = (target: Club, amount: number, playerIds: string[]): Club => ({
      ...target,
      playerIds,
      finances: {
        ...target.finances,
        balance: target.finances.balance - amount,
        signings: {
          year,
          amount:
            (target.finances.signings?.year === year ? target.finances.signings.amount : 0) +
            (amount > 0 ? amount : amount * REINVESTED),
        },
      },
    })
    clubs.set(buyer.id, signed(buyer, fee, [...new Set([...buyer.playerIds, player.id])]))
    clubs.set(seller.id, signed(seller, -fee, seller.playerIds.filter((id) => id !== player.id)))
    changed.add(buyer.id).add(seller.id)
    squads.set(buyer.id, describeSquad([...squad.players, { ...item, player }]))
    squads.set(
      seller.id,
      describeSquad(squads.get(seller.id)!.players.filter((mate) => mate !== item)),
    )
    deals.push({
      player,
      record: {
        id: `deal_${today}_${player.id}`,
        playerId: player.id,
        fromClubId: seller.id,
        toClubId: buyer.id,
        type: 'permanent',
        fee,
        date: today,
      },
    })
  }
  return { deals, clubs: [...changed].map((id) => clubs.get(id)!) }
}
