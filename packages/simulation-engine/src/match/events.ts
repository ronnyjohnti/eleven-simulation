import type { MatchEvent, Player } from '@eleven/shared-types'
import type { EffectiveStrength, TeamShape } from './strength'
import { bestPosition, type TacticalModifiers } from './tactics'
import { pitchEffects, type PitchEffects } from './pitch'
import type { SeededRandom } from '../utils/rng'

export interface TeamMatchState {
  clubId: string
  strength: EffectiveStrength
  modifiers: TacticalModifiers
  activePlayers: Player[]
  /** Strength each active player adds to the team, by player id. */
  contributions: Map<string, EffectiveStrength>
  /** Average share of their ability that the active players deliver, from fitness and morale. */
  condition: number
  shape: TeamShape
  /** Part of the time with the ball in this minute, from 0 to 1. */
  possessionShare: number
  /** Players who already have a yellow card in this match. */
  bookedPlayerIds: Set<string>
}

export interface MinuteStatsUpdate {
  homeShots: number
  awayShots: number
  homeShotsOnTarget: number
  awayShotsOnTarget: number
  homeFouls: number
  awayFouls: number
  homeYellowCards: number
  awayYellowCards: number
  homeRedCards: number
  awayRedCards: number
  homexG: number
  awayxG: number
  homeCorners: number
  awayCorners: number
  homeTackles: number
  awayTackles: number
  homePasses: number
  awayPasses: number
  homePassesCompleted: number
  awayPassesCompleted: number
  homeGoals: number
  awayGoals: number
}

export interface MinuteResult {
  events: MatchEvent[]
  statsUpdate: MinuteStatsUpdate
}

function getRandomPlayer(players: Player[], rng: SeededRandom): Player | undefined {
  if (players.length === 0) return undefined
  return players[rng.nextInt(0, players.length - 1)]
}

/** Picks a player with probability proportional to their weight. */
export function getWeightedPlayer(
  players: Player[],
  weightOf: (player: Player) => number,
  rng: SeededRandom,
): Player | undefined {
  const total = players.reduce((sum, player) => sum + weightOf(player), 0)
  if (total <= 0) return getRandomPlayer(players, rng)
  let remaining = rng.next() * total
  for (const player of players) {
    remaining -= weightOf(player)
    if (remaining < 0) return player
  }
  return players.at(-1)
}

// Calibrated on real leagues for about 2.7 goals and 25 shots per match between balanced
// teams. `match-calibration.test.ts` guards these numbers.
const BASE_SHOT_CHANCE = 0.19
/** How much having the ball turns into chances: it helps, but who has it is not always better. */
const POSSESSION_WEIGHT = 0.6
/**
 * How much the difference in quality between the teams decides a match. Real squads are close in
 * attributes, so with a plain ratio the league tables were little more than luck: calibrated for
 * points as spread out as in real leagues.
 */
const QUALITY_WEIGHT = 5
/** Huge gaps stop adding up: no more than about this much, as a natural logarithm. */
const MAX_QUALITY_EFFECT = 0.45
/** Attack over defense, in the team strength scale, of teams of the same level. */
const EVEN_QUALITY = 0.72
const MAX_SHOT_CHANCE = 0.4
const MIN_SHOT_XG = 0.03
const SHOT_XG_RANGE = 0.15
const SHOT_ON_TARGET_CHANCE = 0.35
const ASSIST_CHANCE = 0.65
/** How much better the chances of a counter-attack are. */
const COUNTER_XG = 1.3

// About 10 corners, 34 tackles and 900 passes per match
const CORNER_CHANCE = 0.42
const HEADER_CHANCE = 0.25
const HEADER_XG_RANGE = 0.1
const HEADERS = 4
const AERIAL_WEIGHT = 2
const TACKLE_CHANCE = 0.19
const PASSES_PER_MINUTE = 10
const BASE_ACCURACY = 0.8
const ORDINARY_PASSING = 60
const ACCURACY_PER_POINT = 0.005
const ACCURACY_OF_KEEPING = 0.2
const ACCURACY_LOST_TO_PRESSING = 0.1
/** Shots created at home, and conceded away, relative to a neutral pitch. */
const HOME_ADVANTAGE = 1.13

// About 24 fouls, 4 yellow cards and 0.2 red cards per match
const FOUL_CHANCE = 0.135
const YELLOW_CARD_CHANCE = 0.18
const STRAIGHT_RED_CHANCE = 0.004
/** Booked players hold back, so a second yellow is rarer than the first. */
const BOOKED_CAUTION = 0.4
const GOALKEEPER_FOUL_WEIGHT = 0.05

/** One minute of a team defending: the cards shown if it commits a foul, or null. */
function simulateFoul(
  minute: number,
  team: TeamMatchState,
  rng: SeededRandom,
): MatchEvent[] | null {
  if (rng.next() >= FOUL_CHANCE * team.modifiers.pressingIntensity) return null

  const offender = getWeightedPlayer(
    team.activePlayers,
    (player) => {
      const strength = team.contributions.get(player.id)
      const involvement = (strength?.defense ?? 0) + (strength?.possession ?? 0)
      return bestPosition(player) === 'GK' ? involvement * GOALKEEPER_FOUL_WEIGHT : involvement
    },
    rng,
  )
  if (!offender) return []

  const card = (type: 'yellow_card' | 'red_card', description: string): MatchEvent => ({
    minute,
    type,
    playerId: offender.id,
    clubId: team.clubId,
    description,
  })
  if (rng.next() < STRAIGHT_RED_CHANCE) {
    return [card('red_card', `${offender.name} is sent off with a straight red card!`)]
  }
  const isBooked = team.bookedPlayerIds.has(offender.id)
  if (rng.next() >= YELLOW_CARD_CHANCE * (isBooked ? BOOKED_CAUTION : 1)) return []

  const yellow = card('yellow_card', `${offender.name} receives a yellow card for a bad foul.`)
  return isBooked
    ? [yellow, card('red_card', `${offender.name} is sent off after a second yellow card!`)]
    : [yellow]
}

/** The strengths include tactics, shape and condition, which keep their own plain effect. */
function getAdvantage(
  team: TeamMatchState,
  opponent: TeamMatchState,
  pitch: PitchEffects,
): number {
  const ratio = team.strength.attack / (opponent.strength.defense || 1)
  const circumstances =
    (team.modifiers.attackBonus * team.condition * team.shape.attack) /
    (opponent.modifiers.defenseBonus * opponent.condition * opponent.shape.defense)
  const gap = Math.log(ratio / circumstances / EVEN_QUALITY)
  const effect = MAX_QUALITY_EFFECT * Math.tanh((QUALITY_WEIGHT * pitch.quality * gap) / MAX_QUALITY_EFFECT)
  return EVEN_QUALITY * Math.exp(effect) * circumstances
}

interface Shot {
  xG: number
  onTarget: boolean
  goal?: MatchEvent
}

function shoot(
  minute: number,
  team: TeamMatchState,
  side: 'home' | 'away',
  xG: number,
  finisherWeight: (player: Player) => number,
  rng: SeededRandom,
): Shot {
  if (rng.next() >= SHOT_ON_TARGET_CHANCE) return { xG, onTarget: false }
  if (rng.next() >= xG / SHOT_ON_TARGET_CHANCE) return { xG, onTarget: true }

  const scorer = getWeightedPlayer(team.activePlayers, finisherWeight, rng)
  const assister =
    rng.next() < ASSIST_CHANCE
      ? getWeightedPlayer(
          team.activePlayers.filter((player) => player.id !== scorer?.id),
          (player) => team.contributions.get(player.id)?.possession ?? 0,
          rng,
        )
      : undefined
  const scored = `Goal! ${scorer?.name || 'A player'} scores for the ${side} team`
  return {
    xG,
    onTarget: true,
    goal: {
      minute,
      type: 'goal',
      playerId: scorer?.id,
      relatedPlayerId: assister?.id,
      clubId: team.clubId,
      description: assister ? `${scored} (Assist: ${assister.name}).` : `${scored}.`,
    },
  }
}

export const isGoalkeeper = (player: Player) => bestPosition(player) === 'GK'

/** Who goes up for a corner: the strong ones, and above all the centre-backs and strikers. */
function headingWeight(player: Player): number {
  const position = bestPosition(player)
  if (position === 'GK') return 0
  const role = position === 'CB' || position === 'ST' || position === 'CF' ? 3 : 1
  return role * player.attributes.physical
}

/** How strong the best headers of a team are. */
function aerialPower(team: TeamMatchState): number {
  const strongest = team.activePlayers
    .map((player) => (isGoalkeeper(player) ? 0 : player.attributes.physical))
    .sort((a, b) => b - a)
    .slice(0, HEADERS)
  return strongest.reduce((sum, value) => sum + value, 0) || 1
}

interface Attack {
  shots: Shot[]
  corners: number
  isCounter: boolean
}

/** One minute of a team attacking: it may lose the ball, shoot, and win a corner from the shot. */
function simulateAttack(
  minute: number,
  team: TeamMatchState,
  opponent: TeamMatchState,
  side: 'home' | 'away',
  isTackled: boolean,
  pitch: PitchEffects,
  rng: SeededRandom,
): Attack | null {
  const venue = side === 'home' ? HOME_ADVANTAGE : 1 / HOME_ADVANTAGE
  const possession = (team.possessionShare / 0.5) ** POSSESSION_WEIGHT
  const shotChance = Math.min(
    MAX_SHOT_CHANCE,
    BASE_SHOT_CHANCE * getAdvantage(team, opponent, pitch) * venue * possession,
  )
  if (rng.next() >= shotChance || isTackled) return null

  // The more the opponent has the ball, the more space it leaves behind
  const isCounter =
    rng.next() < team.modifiers.counterAttackProbability * opponent.possessionShare * 2
  const chance = MIN_SHOT_XG + rng.next() * SHOT_XG_RANGE
  const shots = [
    shoot(
      minute,
      team,
      side,
      isCounter ? chance * COUNTER_XG : chance,
      (player) => team.contributions.get(player.id)?.attack ?? 0,
      rng,
    ),
  ]
  if (shots[0]!.goal || rng.next() >= CORNER_CHANCE) return { shots, corners: 0, isCounter }
  if (rng.next() < HEADER_CHANCE) {
    const power = (aerialPower(team) / aerialPower(opponent)) ** AERIAL_WEIGHT
    const xG = (MIN_SHOT_XG + rng.next() * HEADER_XG_RANGE) * Math.min(2, power)
    shots.push(shoot(minute, team, side, xG, headingWeight, rng))
  }
  return { shots, corners: 1, isCounter }
}

/** Whether a team takes the ball in this minute: pressing does it more, and so does chasing it. */
function winsTackle(team: TeamMatchState, opponent: TeamMatchState, rng: SeededRandom): boolean {
  const pressing = Math.sqrt(team.modifiers.pressingIntensity)
  return rng.next() < TACKLE_CHANCE * pressing * (opponent.possessionShare / 0.5)
}

function simulatePasses(
  team: TeamMatchState,
  opponent: TeamMatchState,
  pitch: PitchEffects,
  rng: SeededRandom,
) {
  const passers = team.activePlayers.filter((player) => !isGoalkeeper(player))
  const level =
    passers.reduce((sum, player) => sum + player.attributes.passing, 0) / (passers.length || 1)
  const accuracy =
    BASE_ACCURACY +
    pitch.accuracy +
    (level - ORDINARY_PASSING) * ACCURACY_PER_POINT +
    (team.modifiers.possessionBonus - 1) * ACCURACY_OF_KEEPING -
    (opponent.modifiers.pressingIntensity - 1) * ACCURACY_LOST_TO_PRESSING
  const passes = Math.round(PASSES_PER_MINUTE * team.possessionShare * (0.7 + rng.next() * 0.6))
  const completed = passes * Math.max(0.5, Math.min(0.94, accuracy)) + rng.next() - 0.5
  return { passes, completed: Math.max(0, Math.min(passes, Math.round(completed))) }
}

/**
 * Simulates a single minute of a match, generating events (goals, cards, injuries)
 * and updating match statistics based on team strengths and tactics.
 */
export function simulateMinute(
  minute: number,
  home: TeamMatchState,
  away: TeamMatchState,
  rng: SeededRandom,
  pitch: PitchEffects = pitchEffects(),
): MinuteResult {
  const stats: MinuteStatsUpdate = {
    homeShots: 0,
    awayShots: 0,
    homeShotsOnTarget: 0,
    awayShotsOnTarget: 0,
    homeFouls: 0,
    awayFouls: 0,
    homeYellowCards: 0,
    awayYellowCards: 0,
    homeRedCards: 0,
    awayRedCards: 0,
    homexG: 0,
    awayxG: 0,
    homeCorners: 0,
    awayCorners: 0,
    homeTackles: 0,
    awayTackles: 0,
    homePasses: 0,
    awayPasses: 0,
    homePassesCompleted: 0,
    awayPassesCompleted: 0,
    homeGoals: 0,
    awayGoals: 0,
  }

  const events: MatchEvent[] = []

  // 1. Passes, tackles and attacks
  const isHomeTackling = winsTackle(home, away, rng)
  const isAwayTackling = winsTackle(away, home, rng)
  if (isHomeTackling) stats.homeTackles++
  if (isAwayTackling) stats.awayTackles++

  const homePasses = simulatePasses(home, away, pitch, rng)
  const awayPasses = simulatePasses(away, home, pitch, rng)
  stats.homePasses = homePasses.passes
  stats.homePassesCompleted = homePasses.completed
  stats.awayPasses = awayPasses.passes
  stats.awayPassesCompleted = awayPasses.completed

  const attackOf = (side: 'home' | 'away') => {
    const [team, opponent] = side === 'home' ? [home, away] : [away, home]
    const isTackled = side === 'home' ? isAwayTackling : isHomeTackling
    const attack = simulateAttack(minute, team, opponent, side, isTackled, pitch, rng)
    if (!attack) return
    stats[`${side}Corners`] += attack.corners
    for (const { xG, onTarget, goal } of attack.shots) {
      stats[`${side}Shots`]++
      stats[`${side}xG`] += xG
      if (onTarget) stats[`${side}ShotsOnTarget`]++
      if (!goal) continue
      stats[`${side}Goals`]++
      events.push(goal)
    }
    if (attack.isCounter) {
      events.push({
        minute,
        type: 'tactic_highlight',
        clubId: team.clubId,
        description: `The ${side} team launches a dangerous counter-attack!`,
      })
    }
  }
  attackOf('home')
  attackOf('away')

  // 2. Fouls and Cards
  const homeFoul = simulateFoul(minute, home, rng)
  if (homeFoul) {
    stats.homeFouls++
    stats.homeYellowCards += homeFoul.filter((event) => event.type === 'yellow_card').length
    stats.homeRedCards += homeFoul.filter((event) => event.type === 'red_card').length
    events.push(...homeFoul)
  }

  const awayFoul = simulateFoul(minute, away, rng)
  if (awayFoul) {
    stats.awayFouls++
    stats.awayYellowCards += awayFoul.filter((event) => event.type === 'yellow_card').length
    stats.awayRedCards += awayFoul.filter((event) => event.type === 'red_card').length
    events.push(...awayFoul)
  }

  // 3. Injuries
  const injuryChance = 0.001 * pitch.injuries // Base chance ~0.1% per minute per team
  if (rng.next() < injuryChance * home.modifiers.fatigueRate) {
    const injured = getRandomPlayer(home.activePlayers, rng)
    events.push({
      minute,
      type: 'injury',
      playerId: injured?.id,
      clubId: home.clubId,
      description: `${injured?.name || 'A player'} goes down injured and might need treatment.`,
    })
  }

  if (rng.next() < injuryChance * away.modifiers.fatigueRate) {
    const injured = getRandomPlayer(away.activePlayers, rng)
    events.push({
      minute,
      type: 'injury',
      playerId: injured?.id,
      clubId: away.clubId,
      description: `${injured?.name || 'A player'} goes down injured and might need treatment.`,
    })
  }

  return {
    events,
    statsUpdate: stats,
  }
}
