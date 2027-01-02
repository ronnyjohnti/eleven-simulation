import type {
  MatchEvent,
  MatchStats,
  MatchResult,
  TacticalSetup,
  MatchSimulationSnapshot,
  Player,
  PlayerMatchPerformance,
  PositionCode,
  Match,
  Venue,
} from '@eleven/shared-types'
import { SeededRandom } from '../utils/rng'
import { calculateMatchRating } from './form'
import { getTacticalModifiers, rearrangeLineup } from './tactics'
import { calculateCondition, calculateEffectiveStrength, dayForm, teamShape } from './strength'
import { pitchEffects, type PitchEffects } from './pitch'
import { makeComputerChange, plannedChanges } from './computerSubstitutions'
import { styleForScore } from './computerTactics'
import {
  applyTeamChanges,
  countChangesLeft,
  processSubstitutions,
  type ChangesLeft,
  type TeamChanges,
  type TeamSubState,
} from './substitutions'
import { DefensiveRecord, defendingBonus } from './defending'
import { simulateMinute, type TeamMatchState } from './events'

export interface TeamMatchInput {
  clubId: string
  tactics: TacticalSetup
  players: Player[]
}

export interface SimulationResult {
  result: MatchResult
  events: MatchEvent[]
  stats: MatchStats
  tactics: {
    home: TacticalSetup
    away: TacticalSetup
  }
  playerPerformances: PlayerMatchPerformance[]
}

export interface MatchScore {
  homeGoals: number
  awayGoals: number
}

export type TacticsUpdate = Partial<Pick<TacticalSetup, 'style' | 'formation' | 'instructions'>>
export type TeamUpdate = TacticsUpdate & TeamChanges
export type HomeTacticsUpdate = TacticsUpdate

export interface MatchSimulationSession {
  readonly minute: number
  readonly events: MatchEvent[]
  readonly score: MatchScore
  readonly isExtraTime: boolean
  readonly stats: MatchStats
  readonly tactics: SimulationResult['tactics']
  readonly finished: boolean
  readonly finalResult: SimulationResult | undefined
  /** How each player is doing, with the rating of this minute until the match ends. */
  readonly performances: PlayerMatchPerformance[]
  snapshot(): MatchSimulationSnapshot
  advanceMinute(): MatchEvent[]
  updateTactics(clubId: string, update: TacticsUpdate): void
  updateHomeTactics(update: HomeTacticsUpdate): void
  substitute(clubId: string, outgoingPlayerId: string, incomingPlayerId: string): MatchEvent
  /** Everything the manager changes in one stop: all of it is accepted, or nothing is. */
  changeTeam(clubId: string, update: TeamUpdate): MatchEvent[]
  changesLeft(clubId: string): ChangesLeft
  /** From now on only the manager changes this club: nobody comes on and nothing changes alone. */
  takeCharge(clubId: string): void
  /** The assistant changes players and style until the end, like the coach of any other club. */
  handOver(clubId: string): void
}

export const MATCH_MINUTES = 90
export const EXTRA_TIME_MINUTES = 120
const MAX_SUBSTITUTIONS = 5
const MAX_STOPS = 3
/** Who is hurt and stays on the pitch has no more than this left. */
const HURT_FITNESS = 35
/** Stats that a match resumed from an older version does not have yet. */
const COUNTED_STATS = [
  'homeCorners',
  'awayCorners',
  'homeTackles',
  'awayTackles',
  'homePasses',
  'awayPasses',
  'homePassesCompleted',
  'awayPassesCompleted',
] as const

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

/**
 * How a session copies what it receives and gives. Matches played in the background change only
 * the fitness and the lineups, so they do without the deep copies of the ones on the screen.
 */
interface CopyMode {
  value: <T>(value: T) => T
  player: (player: Player) => Player
  tactics: (tactics: TacticalSetup) => TacticalSetup
}
const DEEP_COPY: CopyMode = { value: clone, player: clone, tactics: clone }
const LIGHT_COPY: CopyMode = {
  value: (value) => value,
  player: (player) => ({ ...player }),
  tactics: (tactics) => ({
    ...tactics,
    lineup: tactics.lineup.map((entry) => ({ ...entry })),
    substitutes: [...tactics.substitutes],
  }),
}

function createInitialStats(): MatchStats {
  return {
    homePossession: 50,
    awayPossession: 50,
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
  }
}

/** Setups may list the bench as players or ids; a live session always works with ids. */
function toBenchIds(substitutes: TacticalSetup['substitutes']): string[] {
  return substitutes.map((item) => (typeof item === 'string' ? item : item.id))
}

class MatchSimulationSessionImpl implements MatchSimulationSession {
  private readonly rng: SeededRandom
  private readonly home: TeamMatchInput
  private readonly away: TeamMatchInput
  private readonly homePlayersMap: Map<string, Player>
  private readonly awayPlayersMap: Map<string, Player>
  private readonly homeTactics: TacticalSetup
  private readonly awayTactics: TacticalSetup
  private readonly homeSubState: TeamSubState
  private readonly awaySubState: TeamSubState
  private readonly homeInjured: Set<string>
  private readonly awayInjured: Set<string>
  private readonly homeRedCarded: Set<string>
  private readonly awayRedCarded: Set<string>
  private readonly allEvents: MatchEvent[] = []
  private readonly matchStats = createInitialStats()
  private readonly playerMinutes = new Map<string, number>()
  private readonly days = new Map<string, number>()
  /** Nothing in a match that began in a version without it, which would be judged by half. */
  private readonly defending: DefensiveRecord | undefined
  private readonly changeMinutes: { home: number[]; away: number[] }
  private currentMinute = 0
  /** The club whose changes are all made by the manager. */
  private clubInCharge: string | undefined
  private homeGoals = 0
  private awayGoals = 0
  private homePossessionTotal = 0
  private lastMinute = MATCH_MINUTES
  private readonly pitch: PitchEffects
  private completedResult: SimulationResult | undefined

  constructor(
    home: TeamMatchInput,
    away: TeamMatchInput,
    private readonly seed: number,
    snapshot?: MatchSimulationSnapshot,
    private readonly copy: CopyMode = DEEP_COPY,
    isBigMatch = false,
    /** With it, a tie that is level after 90 minutes goes on: the goals of each side before. */
    private readonly extraTimeFrom?: { home: number; away: number },
    pitchQuality?: Venue['pitchQuality'],
  ) {
    this.pitch = pitchEffects(pitchQuality)
    const longest = extraTimeFrom ? EXTRA_TIME_MINUTES : MATCH_MINUTES
    if (
      snapshot &&
      (snapshot.homeTeam.clubId !== home.clubId ||
        snapshot.awayTeam.clubId !== away.clubId ||
        !Number.isInteger(snapshot.minute) ||
        snapshot.minute < 0 ||
        snapshot.minute >= longest)
    ) {
      throw new Error('The saved match session does not match the teams or has an invalid minute')
    }

    this.home = home
    this.away = away
    this.rng = new SeededRandom(seed)
    this.changeMinutes = {
      home: plannedChanges(home.clubId, seed),
      away: plannedChanges(away.clubId, seed),
    }
    if (snapshot) this.rng.setState(snapshot.rngState)
    this.homePlayersMap = new Map(
      (snapshot?.homeTeam.players ?? home.players).map((player) => [player.id, copy.player(player)]),
    )
    this.awayPlayersMap = new Map(
      (snapshot?.awayTeam.players ?? away.players).map((player) => [player.id, copy.player(player)]),
    )
    for (const player of [...this.homePlayersMap.values(), ...this.awayPlayersMap.values()]) {
      this.days.set(player.id, dayForm(player, seed, isBigMatch))
    }
    if (!snapshot || snapshot.defending) {
      this.defending = new DefensiveRecord(seed, snapshot?.defending)
    }
    this.homeTactics = copy.tactics(snapshot?.homeTeam.tactics ?? home.tactics)
    this.awayTactics = copy.tactics(snapshot?.awayTeam.tactics ?? away.tactics)
    this.homeSubState = {
      lineup: this.homeTactics.lineup,
      bench: toBenchIds(snapshot?.homeTeam.substitutes ?? this.homeTactics.substitutes),
      subsMade: snapshot?.homeTeam.substitutionsMade ?? 0,
      maxSubs: MAX_SUBSTITUTIONS,
      maxStops: MAX_STOPS,
    }
    this.awaySubState = {
      lineup: this.awayTactics.lineup,
      bench: toBenchIds(snapshot?.awayTeam.substitutes ?? this.awayTactics.substitutes),
      subsMade: snapshot?.awayTeam.substitutionsMade ?? 0,
      maxSubs: MAX_SUBSTITUTIONS,
      maxStops: MAX_STOPS,
    }
    this.homeTactics.substitutes = this.homeSubState.bench
    this.awayTactics.substitutes = this.awaySubState.bench
    this.homeInjured = new Set(snapshot?.homeTeam.injuredPlayerIds ?? [])
    this.awayInjured = new Set(snapshot?.awayTeam.injuredPlayerIds ?? [])
    this.homeRedCarded = new Set(snapshot?.homeTeam.redCardedPlayerIds ?? [])
    this.awayRedCarded = new Set(snapshot?.awayTeam.redCardedPlayerIds ?? [])

    if (snapshot) {
      this.allEvents.push(...clone(snapshot.events))
      Object.assign(this.matchStats, clone(snapshot.stats))
      this.currentMinute = snapshot.minute
      if (snapshot.minute >= MATCH_MINUTES) this.startExtraTime()
      this.homeGoals = snapshot.homeGoals
      this.awayGoals = snapshot.awayGoals
      this.homePossessionTotal = snapshot.homePossessionTotal
      for (const [playerId, minutes] of Object.entries(snapshot.playerMinutes)) {
        this.playerMinutes.set(playerId, minutes)
      }
    } else {
      for (const entry of this.homeTactics.lineup) {
        const id = (entry as { playerId?: string; player?: Player }).playerId ?? entry.player?.id
        if (id) this.playerMinutes.set(id, 0)
      }
      for (const entry of this.awayTactics.lineup) {
        const id = (entry as { playerId?: string; player?: Player }).playerId ?? entry.player?.id
        if (id) this.playerMinutes.set(id, 0)
      }
    }
  }

  get minute(): number {
    return this.currentMinute
  }

  get events(): MatchEvent[] {
    return clone(this.allEvents)
  }

  get score(): MatchScore {
    return { homeGoals: this.homeGoals, awayGoals: this.awayGoals }
  }

  get stats(): MatchStats {
    return clone(this.matchStats)
  }

  get tactics(): SimulationResult['tactics'] {
    return { home: this.copy.tactics(this.homeTactics), away: this.copy.tactics(this.awayTactics) }
  }

  get finished(): boolean {
    return this.currentMinute >= this.lastMinute
  }

  get isExtraTime(): boolean {
    return this.lastMinute > MATCH_MINUTES
  }

  /** Thirty more minutes, with one more substitution and one more stop for each side. */
  private startExtraTime(): void {
    this.lastMinute = EXTRA_TIME_MINUTES
    for (const state of [this.homeSubState, this.awaySubState]) {
      state.maxSubs = MAX_SUBSTITUTIONS + 1
      state.maxStops = MAX_STOPS + 1
    }
  }

  private isTieLevel(): boolean {
    const { extraTimeFrom: before } = this
    return (
      before !== undefined && before.home + this.homeGoals === before.away + this.awayGoals
    )
  }

  get finalResult(): SimulationResult | undefined {
    return this.completedResult ? this.copy.value(this.completedResult) : undefined
  }

  snapshot(): MatchSimulationSnapshot {
    if (this.finished) throw new Error('A finished match does not have a live snapshot')
    return {
      minute: this.currentMinute,
      rngState: this.rng.getState(),
      homeTeam: {
        clubId: this.home.clubId,
        players: [...this.homePlayersMap.values()].map(clone),
        tactics: clone(this.homeTactics),
        substitutes: [...this.homeSubState.bench],
        substitutionsMade: this.homeSubState.subsMade,
        injuredPlayerIds: [...this.homeInjured],
        redCardedPlayerIds: [...this.homeRedCarded],
      },
      awayTeam: {
        clubId: this.away.clubId,
        players: [...this.awayPlayersMap.values()].map(clone),
        tactics: clone(this.awayTactics),
        substitutes: [...this.awaySubState.bench],
        substitutionsMade: this.awaySubState.subsMade,
        injuredPlayerIds: [...this.awayInjured],
        redCardedPlayerIds: [...this.awayRedCarded],
      },
      events: this.events,
      stats: this.stats,
      homeGoals: this.homeGoals,
      awayGoals: this.awayGoals,
      homePossessionTotal: this.homePossessionTotal,
      playerMinutes: Object.fromEntries(this.playerMinutes),
      ...(this.defending ? { defending: this.defending.toJSON() } : {}),
    }
  }

  updateTactics(clubId: string, update: TacticsUpdate): void {
    this.assertCanChangeMatch()
    const tactics =
      clubId === this.home.clubId
        ? this.homeTactics
        : clubId === this.away.clubId
          ? this.awayTactics
          : undefined
    if (!tactics) throw new Error(`Unknown club: ${clubId}`)
    if (update.style !== undefined) tactics.style = update.style
    if (update.formation !== undefined && update.formation !== tactics.formation) {
      const isHome = tactics === this.homeTactics
      tactics.formation = update.formation
      // In place: the substitutions work on the same list
      tactics.lineup.splice(
        0,
        tactics.lineup.length,
        ...rearrangeLineup(
          tactics.lineup,
          isHome ? this.homePlayersMap : this.awayPlayersMap,
          isHome ? this.homeRedCarded : this.awayRedCarded,
          update.formation,
        ),
      )
    }
    if (update.instructions !== undefined) tactics.instructions = clone(update.instructions)
  }

  updateHomeTactics(update: HomeTacticsUpdate): void {
    this.updateTactics(this.home.clubId, update)
  }

  private sideOf(clubId: string) {
    if (clubId === this.home.clubId) {
      return {
        state: this.homeSubState,
        players: this.homePlayersMap,
        injured: this.homeInjured,
        sentOff: this.homeRedCarded,
      }
    }
    if (clubId === this.away.clubId) {
      return {
        state: this.awaySubState,
        players: this.awayPlayersMap,
        injured: this.awayInjured,
        sentOff: this.awayRedCarded,
      }
    }
    throw new Error(`Unknown club: ${clubId}`)
  }

  changesLeft(clubId: string): ChangesLeft {
    const { state } = this.sideOf(clubId)
    return countChangesLeft(state, this.allEvents, clubId, this.currentMinute + 1)
  }

  takeCharge(clubId: string): void {
    this.sideOf(clubId)
    this.clubInCharge = clubId
  }

  handOver(clubId: string): void {
    this.sideOf(clubId)
    if (this.clubInCharge === clubId) this.clubInCharge = undefined
    const tactics = clubId === this.home.clubId ? this.homeTactics : this.awayTactics
    tactics.computerStyle = tactics.style
  }

  substitute(clubId: string, outgoingPlayerId: string, incomingPlayerId: string): MatchEvent {
    return this.changeTeam(clubId, {
      substitutions: [{ outgoingPlayerId, incomingPlayerId }],
    })[0]!
  }

  changeTeam(clubId: string, { substitutions, positions, ...tactics }: TeamUpdate): MatchEvent[] {
    this.assertCanChangeMatch()
    const events = applyTeamChanges(
      { clubId, ...this.sideOf(clubId) },
      { ...(substitutions ? { substitutions } : {}), ...(positions ? { positions } : {}) },
      this.allEvents,
      // It happens before the next minute is played, so at half-time it is the 46th
      this.currentMinute + 1,
    )
    if (positions && tactics.formation) {
      // The manager already chose the place of each one
      const own = clubId === this.home.clubId ? this.homeTactics : this.awayTactics
      own.formation = tactics.formation
    }
    this.updateTactics(clubId, tactics)
    this.allEvents.push(...events)
    return clone(events)
  }

  advanceMinute(): MatchEvent[] {
    if (this.finished) throw new Error('The match is already finished')

    const minute = this.currentMinute + 1
    const lead = this.homeGoals - this.awayGoals
    for (const [tactics, own] of [
      [this.homeTactics, lead],
      [this.awayTactics, -lead],
    ] as const) {
      if (tactics.computerStyle) tactics.style = styleForScore(tactics.computerStyle, minute, own)
    }
    const homeModifiers = getTacticalModifiers(
      this.homeTactics.style,
      this.homeTactics.instructions,
      this.homeTactics.formation,
    )
    const awayModifiers = getTacticalModifiers(
      this.awayTactics.style,
      this.awayTactics.instructions,
      this.awayTactics.formation,
    )
    const getActivePlayers = (
      state: TeamSubState,
      players: Map<string, Player>,
      redCarded: Set<string>,
    ) =>
      state.lineup
        .map((entry) => {
          const id = entry.playerId ?? entry.player?.id
          return id ? players.get(id) : undefined
        })
        .filter((player): player is Player => player !== undefined && !redCarded.has(player.id))
    const homeActive = getActivePlayers(this.homeSubState, this.homePlayersMap, this.homeRedCarded)
    const awayActive = getActivePlayers(this.awaySubState, this.awayPlayersMap, this.awayRedCarded)
    for (const player of [...homeActive, ...awayActive]) {
      this.playerMinutes.set(player.id, (this.playerMinutes.get(player.id) ?? 0) + 1)
    }

    const getTeamStrength = (
      active: Player[],
      state: TeamSubState,
      modifiers: ReturnType<typeof getTacticalModifiers>,
    ) => {
      let attack = 0
      let defense = 0
      let possession = 0
      let condition = 0
      const contributions: TeamMatchState['contributions'] = new Map()
      for (const player of active) {
        player.fitness = Math.max(0, player.fitness - modifiers.fatigueRate * this.pitch.fatigue * 0.1)
        const lineupEntry = state.lineup.find((entry) => entry.playerId === player.id)
        const position = (lineupEntry ? lineupEntry.position : 'CM') as PositionCode
        const strength = calculateEffectiveStrength(player, position, modifiers)
        const day = this.days.get(player.id) ?? 1
        strength.attack *= day
        strength.defense *= day
        strength.possession *= day
        contributions.set(player.id, strength)
        attack += strength.attack
        defense += strength.defense
        possession += strength.possession
        condition += calculateCondition(player) / active.length
      }
      return {
        strength: { attack, defense, possession, overall: attack + defense + possession },
        contributions,
        condition: condition || 1,
        shape: teamShape(state.lineup.map(({ position }) => position)),
      }
    }

    const homeTeam = getTeamStrength(homeActive, this.homeSubState, homeModifiers)
    const awayTeam = getTeamStrength(awayActive, this.awaySubState, awayModifiers)
    const totalPossession = homeTeam.strength.possession + awayTeam.strength.possession || 1
    const homeShare = homeTeam.strength.possession / totalPossession
    this.homePossessionTotal += homeShare

    const bookedPlayerIds = new Set(
      this.allEvents.flatMap((event) =>
        event.type === 'yellow_card' && event.playerId ? [event.playerId] : [],
      ),
    )
    const homeMatchState: TeamMatchState = {
      clubId: this.home.clubId,
      ...homeTeam,
      modifiers: homeModifiers,
      possessionShare: homeShare,
      activePlayers: homeActive,
      bookedPlayerIds,
    }
    const awayMatchState: TeamMatchState = {
      clubId: this.away.clubId,
      ...awayTeam,
      modifiers: awayModifiers,
      possessionShare: 1 - homeShare,
      activePlayers: awayActive,
      bookedPlayerIds,
    }

    const minuteResult = simulateMinute(
      minute,
      homeMatchState,
      awayMatchState,
      this.rng,
      this.pitch,
    )
    const minuteEvents = [...minuteResult.events]
    this.allEvents.push(...minuteResult.events)

    const update = minuteResult.statsUpdate
    this.defending?.addMinute(minute, homeMatchState, awayMatchState, update)
    this.matchStats.homeShots += update.homeShots
    this.matchStats.awayShots += update.awayShots
    this.matchStats.homeShotsOnTarget += update.homeShotsOnTarget
    this.matchStats.awayShotsOnTarget += update.awayShotsOnTarget
    this.matchStats.homeFouls += update.homeFouls
    this.matchStats.awayFouls += update.awayFouls
    this.matchStats.homeYellowCards += update.homeYellowCards
    this.matchStats.awayYellowCards += update.awayYellowCards
    this.matchStats.homeRedCards += update.homeRedCards
    this.matchStats.awayRedCards += update.awayRedCards
    this.matchStats.homexG += update.homexG
    this.matchStats.awayxG += update.awayxG
    for (const key of COUNTED_STATS) {
      this.matchStats[key] = (this.matchStats[key] ?? 0) + update[key]
    }
    this.homeGoals += update.homeGoals
    this.awayGoals += update.awayGoals

    for (const event of minuteResult.events) {
      if (event.type === 'red_card' && event.playerId) {
        if (event.clubId === this.home.clubId) this.homeRedCarded.add(event.playerId)
        if (event.clubId === this.away.clubId) this.awayRedCarded.add(event.playerId)
      }
      if (event.type === 'injury' && event.playerId) {
        if (event.clubId === this.home.clubId) this.homeInjured.add(event.playerId)
        if (event.clubId === this.away.clubId) this.awayInjured.add(event.playerId)
        if (event.clubId === this.clubInCharge) {
          const hurt = this.sideOf(event.clubId).players.get(event.playerId)
          if (hurt) hurt.fitness = Math.min(hurt.fitness, HURT_FITNESS)
        }
      }
    }

    const homeSubEvents = this.automaticChanges(minute, this.home.clubId)
    const awaySubEvents = this.automaticChanges(minute, this.away.clubId)
    homeSubEvents.push(...this.computerChanges(minute, true))
    awaySubEvents.push(...this.computerChanges(minute, false))
    this.allEvents.push(...homeSubEvents, ...awaySubEvents)
    minuteEvents.push(...homeSubEvents, ...awaySubEvents)

    this.currentMinute = minute
    this.matchStats.homePossession = Math.round((this.homePossessionTotal / minute) * 100)
    this.matchStats.awayPossession = 100 - this.matchStats.homePossession

    if (minute === MATCH_MINUTES && this.isTieLevel()) this.startExtraTime()
    if (this.finished) {
      this.matchStats.homexG = Math.round(this.matchStats.homexG * 100) / 100
      this.matchStats.awayxG = Math.round(this.matchStats.awayxG * 100) / 100
      this.completedResult = {
        result: this.isExtraTime ? { ...this.score, extraTime: true } : this.score,
        events: this.copy.value(this.allEvents),
        stats: this.copy.value(this.matchStats),
        tactics: this.tactics,
        playerPerformances: this.performances,
      }
    }

    return this.copy.value(minuteEvents)
  }

  private canStop(minute: number, clubId: string): boolean {
    const left = countChangesLeft(this.sideOf(clubId).state, this.allEvents, clubId, minute)
    return left.substitutions > 0 && left.canStop
  }

  private automaticChanges(minute: number, clubId: string): MatchEvent[] {
    if (clubId === this.clubInCharge || !this.canStop(minute, clubId)) return []
    const { state, players, injured, sentOff } = this.sideOf(clubId)
    return processSubstitutions(minute, clubId, state, players, injured, sentOff)
  }

  /** The changes that the coach of a club of the computer planned for this minute. */
  private computerChanges(minute: number, isHome: boolean): MatchEvent[] {
    const tactics = isHome ? this.homeTactics : this.awayTactics
    if (!tactics.computerStyle) return []
    const { clubId } = isHome ? this.home : this.away
    const due = this.changeMinutes[isHome ? 'home' : 'away'].filter((planned) => planned === minute)
    if (due.length === 0 || !this.canStop(minute, clubId)) return []
    const lead = (this.homeGoals - this.awayGoals) * (isHome ? 1 : -1)
    // The changes of this minute are not among the events yet
    const cameOn = new Set<string>()
    return due.flatMap(() => {
      const idsOf = (type: MatchEvent['type']) =>
        this.allEvents.flatMap((event) =>
          event.type === type && event.playerId ? [event.playerId] : [],
        )
      const change = makeComputerChange(isHome ? this.homeSubState : this.awaySubState, {
        minute,
        clubId,
        lead,
        seed: this.seed,
        players: isHome ? this.homePlayersMap : this.awayPlayersMap,
        unavailable: new Set([
          ...(isHome ? this.homeInjured : this.awayInjured),
          ...(isHome ? this.homeRedCarded : this.awayRedCarded),
          ...idsOf('substitution'),
          ...cameOn,
        ]),
        booked: new Set(idsOf('yellow_card')),
      })
      if (change?.playerId) cameOn.add(change.playerId)
      return change ?? []
    })
  }

  get performances(): PlayerMatchPerformance[] {
    const playedShare = Math.min(1, this.currentMinute / MATCH_MINUTES)
    const performances = [
      ...this.homePlayersMap.values(),
      ...this.awayPlayersMap.values(),
    ].map((player) => ({
      playerId: player.id,
      isHome: this.homePlayersMap.has(player.id),
      minutesPlayed: this.playerMinutes.get(player.id) ?? 0,
      goals: this.allEvents.filter((event) => event.type === 'goal' && event.playerId === player.id)
        .length,
      assists: this.allEvents.filter(
        (event) => event.type === 'goal' && event.relatedPlayerId === player.id,
      ).length,
      yellowCards: this.allEvents.filter(
        (event) => event.type === 'yellow_card' && event.playerId === player.id,
      ).length,
      redCards: this.allEvents.filter(
        (event) => event.type === 'red_card' && event.playerId === player.id,
      ).length,
      injured: this.homeInjured.has(player.id) || this.awayInjured.has(player.id),
      fitness: player.fitness,
    }))
    return performances.map((performance) => {
      const { playerId, isHome, minutesPlayed } = performance
      const player = (isHome ? this.homePlayersMap : this.awayPlayersMap).get(playerId)
      if (minutesPlayed === 0 || !player) return performance
      const goals = isHome
        ? { scored: this.homeGoals, conceded: this.awayGoals }
        : { scored: this.awayGoals, conceded: this.homeGoals }
      const defending = this.defending?.of(playerId)
      const { homePossession, awayPossession } = this.matchStats
      return {
        ...performance,
        ...(defending ? { defending } : {}),
        rating: calculateMatchRating(
          player,
          performance,
          goals,
          this.days.get(playerId),
          playedShare,
          defending &&
            defendingBonus(player, defending, minutesPlayed, isHome ? awayPossession : homePossession),
        ),
      }
    })
  }

  private assertCanChangeMatch(): void {
    if (this.finished) throw new Error('The match is already finished')
  }
}

/**
 * Creates a deterministic match session that can be advanced one minute at a time.
 */
export function createMatchSession(
  match: Match,
  seed: number,
  snapshot?: MatchSimulationSnapshot,
): MatchSimulationSession
export function createMatchSession(
  home: TeamMatchInput,
  away: TeamMatchInput,
  seed: number,
  snapshot?: MatchSimulationSnapshot,
): MatchSimulationSession
export function createMatchSession(
  matchOrHome: Match | TeamMatchInput,
  seedOrAway: number | TeamMatchInput,
  snapshotOrSeed?: MatchSimulationSnapshot | number,
  optionalSnapshot?: MatchSimulationSnapshot,
): MatchSimulationSession {
  if ('clubId' in matchOrHome) {
    const home = matchOrHome
    const away = seedOrAway as TeamMatchInput
    const seed = snapshotOrSeed as number
    const snapshot = optionalSnapshot
    return new MatchSimulationSessionImpl(home, away, seed, snapshot)
  }

  const match = matchOrHome
  const { tactics } = match
  if (!tactics) throw new Error('The match has no tactics to be played with')
  const seed = seedOrAway as number
  const snapshot = snapshotOrSeed as MatchSimulationSnapshot | undefined
  const homeClubId = match.homeClubId ?? match.homeClub?.id ?? ''
  const awayClubId = match.awayClubId ?? match.awayClub?.id ?? ''
  const homeInput: TeamMatchInput = {
    clubId: homeClubId,
    tactics: tactics.home,
    players:
      tactics.home.players ??
      tactics.home.lineup
        .map((l) => l.player)
        .filter((p): p is Player => p !== undefined),
  }
  const awayInput: TeamMatchInput = {
    clubId: awayClubId,
    tactics: tactics.away,
    players:
      tactics.away.players ??
      tactics.away.lineup
        .map((l) => l.player)
        .filter((p): p is Player => p !== undefined),
  }
  return new MatchSimulationSessionImpl(
    homeInput,
    awayInput,
    seed,
    snapshot,
    DEEP_COPY,
    match.isBigMatch,
    match.extraTimeFrom,
    match.pitchQuality,
  )
}

/**
 * Simulates a complete match using the incremental session API. With `extraTimeFrom`, it goes on
 * when the tie is level after 90 minutes.
 */
export function simulateMatch(
  home: TeamMatchInput,
  away: TeamMatchInput,
  seed: number,
  isBigMatch = false,
  extraTimeFrom?: { home: number; away: number },
  pitchQuality?: Venue['pitchQuality'],
): SimulationResult {
  const session = new MatchSimulationSessionImpl(
    home,
    away,
    seed,
    undefined,
    LIGHT_COPY,
    isBigMatch,
    extraTimeFrom,
    pitchQuality,
  )
  while (!session.finished) session.advanceMinute()
  return session.finalResult as SimulationResult
}
