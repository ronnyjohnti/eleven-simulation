import type { DefensiveActions, Player, PositionCode } from '@eleven/shared-types'
import { SeededRandom } from '../utils/rng'
import { getWeightedPlayer, isGoalkeeper, type MinuteStatsUpdate, type TeamMatchState } from './events'
import { getMainPosition } from './strength'

// Per team and match: about 10 interceptions, 18 clearances, 4 blocks and 45 duels won
const INTERCEPTED_PASSES = 0.15
const CLEARANCE_CHANCE = 0.15
const CORNER_CLEARED = 0.7
const MISSED_SHOT_BLOCKED = 0.45
const DUEL_CHANCE = 0.45
/** How much the better of two players wins their duels. */
const DUEL_QUALITY = 3

/** What each action adds to the rating of the match. */
const VALUES: Record<Exclude<keyof DefensiveActions, 'duels'>, number> = {
  tackles: 0.08,
  interceptions: 0.1,
  clearances: 0.05,
  blocks: 0.12,
  saves: 0.18,
  duelsWon: 0.05,
}
const DUEL_LOST = -0.05
/**
 * What an ordinary player of each position adds in 90 minutes, which the rating already expects
 * from him. Measured between balanced teams; `defending.test.ts` guards these numbers.
 */
const USUAL: Record<PositionCode, number> = {
  GK: 0.59,
  CB: 0.72,
  LB: 0.55,
  RB: 0.55,
  LWB: 0.32,
  RWB: 0.32,
  CDM: 0.6,
  CM: 0.35,
  LM: 0.18,
  RM: 0.18,
  CAM: 0.11,
  LW: 0,
  RW: 0,
  CF: -0.07,
  ST: -0.07,
}
/** A quiet match costs little, and a great one is worth about as much as a goal. */
const MIN_BONUS = -0.4
const MAX_BONUS = 1

export const noActions = (): DefensiveActions => ({
  tackles: 0,
  interceptions: 0,
  clearances: 0,
  blocks: 0,
  saves: 0,
  duels: 0,
  duelsWon: 0,
})

export function addActions(
  total: DefensiveActions | undefined,
  actions: DefensiveActions,
): DefensiveActions {
  const sum = { ...(total ?? noActions()) }
  for (const key of Object.keys(sum) as (keyof DefensiveActions)[]) sum[key] += actions[key]
  return sum
}

/** What everyone did to defend in a match. */
export class DefensiveRecord {
  private readonly actions: Map<string, DefensiveActions>

  constructor(
    private readonly seed: number,
    saved: Record<string, DefensiveActions> = {},
  ) {
    this.actions = new Map(Object.entries(saved).map(([id, actions]) => [id, { ...actions }]))
  }

  of(playerId: string): DefensiveActions {
    return { ...(this.actions.get(playerId) ?? noActions()) }
  }

  toJSON(): Record<string, DefensiveActions> {
    return Object.fromEntries([...this.actions].map(([id, actions]) => [id, { ...actions }]))
  }

  private add(player: Player | undefined, action: keyof DefensiveActions, count = 1): void {
    if (!player || count === 0) return
    const actions = this.actions.get(player.id)
    if (actions) actions[action] += count
    else this.actions.set(player.id, { ...noActions(), [action]: count })
  }

  /**
   * Gives to each player his part in what the teams did in the minute. The chances come from
   * numbers of their own, so they change nothing in the match.
   */
  addMinute(
    minute: number,
    home: TeamMatchState,
    away: TeamMatchState,
    stats: MinuteStatsUpdate,
  ): void {
    const rng = new SeededRandom((this.seed ^ Math.imul(minute, 0x9e3779b1)) >>> 0)
    this.defend(home, away, rng, {
      tackles: stats.homeTackles,
      lostPasses: stats.awayPasses - stats.awayPassesCompleted,
      missed: stats.awayShots - stats.awayShotsOnTarget,
      saves: stats.awayShotsOnTarget - stats.awayGoals,
      corners: stats.awayCorners,
    })
    this.defend(away, home, rng, {
      tackles: stats.awayTackles,
      lostPasses: stats.homePasses - stats.homePassesCompleted,
      missed: stats.homeShots - stats.homeShotsOnTarget,
      saves: stats.homeShotsOnTarget - stats.homeGoals,
      corners: stats.homeCorners,
    })
    if (rng.next() < DUEL_CHANCE) this.contest(home, away, rng)
    if (rng.next() < DUEL_CHANCE) this.contest(away, home, rng)
  }

  private defend(
    team: TeamMatchState,
    opponent: TeamMatchState,
    rng: SeededRandom,
    minute: { tackles: number; lostPasses: number; missed: number; saves: number; corners: number },
  ): void {
    const pick = (weightOf: (defense: number, possession: number, player: Player) => number) =>
      getWeightedPlayer(
        team.activePlayers,
        (player) => {
          const strength = team.contributions.get(player.id)
          if (!strength || isGoalkeeper(player)) return 0
          return weightOf(strength.defense, strength.possession, player)
        },
        rng,
      )
    /** Who wins balls in the area: the centre-backs, and above all the strong ones. */
    const inTheArea = () => pick((defense, _, { attributes }) => defense ** 2 * attributes.physical)

    if (minute.tackles > 0) {
      const winner = pick((defense, possession) => defense + possession * 0.5)
      this.add(winner, 'tackles')
      this.add(winner, 'duels')
      this.add(winner, 'duelsWon')
      this.add(attackerOf(opponent, rng), 'duels')
    }
    for (let pass = 0; pass < minute.lostPasses; pass++) {
      if (rng.next() < INTERCEPTED_PASSES) {
        this.add(pick((defense, possession) => defense + possession * 0.2), 'interceptions')
      }
    }
    for (let shot = 0; shot < minute.missed; shot++) {
      if (rng.next() < MISSED_SHOT_BLOCKED) this.add(inTheArea(), 'blocks')
    }
    if (rng.next() < CLEARANCE_CHANCE * opponent.possessionShare * 2) {
      this.add(inTheArea(), 'clearances')
    }
    for (let corner = 0; corner < minute.corners; corner++) {
      if (rng.next() < CORNER_CLEARED) this.add(inTheArea(), 'clearances')
    }
    this.add(team.activePlayers.find(isGoalkeeper), 'saves', minute.saves)
  }

  /** A player of a team tries to get past one of the other. */
  private contest(attacking: TeamMatchState, defending: TeamMatchState, rng: SeededRandom): void {
    const attacker = attackerOf(attacking, rng)
    const defender = getWeightedPlayer(
      defending.activePlayers,
      (player) =>
        isGoalkeeper(player) ? 0 : (defending.contributions.get(player.id)?.defense ?? 0),
      rng,
    )
    if (!attacker || !defender) return
    const { attributes: own } = defender
    const { attributes: other } = attacker
    const stopping = (own.defending * 0.6 + own.physical * 0.4) * defending.condition
    const passing =
      (other.technique * 0.4 + other.speed * 0.3 + other.physical * 0.3) * attacking.condition
    const [a, b] = [stopping ** DUEL_QUALITY, passing ** DUEL_QUALITY]
    this.add(defender, 'duels')
    this.add(attacker, 'duels')
    this.add(rng.next() * (a + b || 1) < a ? defender : attacker, 'duelsWon')
  }
}

const attackerOf = (team: TeamMatchState, rng: SeededRandom) =>
  getWeightedPlayer(
    team.activePlayers,
    (player) => (isGoalkeeper(player) ? 0 : (team.contributions.get(player.id)?.attack ?? 0)),
    rng,
  )

/** What the actions are worth, before taking away what is usual. */
export const valueOfActions = (actions: DefensiveActions): number =>
  Object.entries(VALUES).reduce(
    (sum, [action, value]) => sum + actions[action as keyof typeof VALUES] * value,
    (actions.duels - actions.duelsWon) * DUEL_LOST,
  )

/**
 * What defending adds to the rating of the player: how far he was from what is usual in his
 * position, for the time he played and the time the opponent had the ball.
 */
export function defendingBonus(
  player: Player,
  actions: DefensiveActions,
  minutesPlayed: number,
  opponentPossession: number,
): number {
  const usual = USUAL[getMainPosition(player)] * (minutesPlayed / 90) * (opponentPossession / 50)
  return Math.max(MIN_BONUS, Math.min(MAX_BONUS, valueOfActions(actions) - usual))
}
