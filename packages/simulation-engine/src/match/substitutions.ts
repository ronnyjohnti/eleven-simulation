import type { Player, LineupEntry, MatchEvent } from '@eleven/shared-types'
import { LocalizedError, localized } from '../utils/localized'

export interface TeamSubState {
  lineup: LineupEntry[]
  bench: (Player | string)[]
  subsMade: number
  maxSubs: number
  /** Times that the match may be stopped for them, whatever the number of players changed. */
  maxStops: number
}

/** The first minute after each break, when changing players does not stop the match. */
const AFTER_BREAK_MINUTES = [46, 91, 106]

export interface ChangesLeft {
  substitutions: number
  maxSubstitutions: number
  stops: number
  maxStops: number
  /** Players may be changed now, in a break or in a stop that is left or already taken. */
  canStop: boolean
  /** Changing now does not use up a stop. */
  isFree: boolean
}

export function countChangesLeft(
  { subsMade, maxSubs, maxStops }: TeamSubState,
  events: MatchEvent[],
  clubId: string,
  minute: number,
): ChangesLeft {
  const stops = new Set(
    events.flatMap((event) =>
      event.type === 'substitution' &&
      event.clubId === clubId &&
      !AFTER_BREAK_MINUTES.includes(event.minute)
        ? [event.minute]
        : [],
    ),
  )
  const left = Math.max(0, maxStops - stops.size)
  const isFree = AFTER_BREAK_MINUTES.includes(minute) || stops.has(minute)
  return {
    substitutions: Math.max(0, maxSubs - subsMade),
    maxSubstitutions: maxSubs,
    stops: left,
    maxStops,
    canStop: isFree || left > 0,
    isFree,
  }
}

export interface TeamChanges {
  substitutions?: { outgoingPlayerId: string; incomingPlayerId: string }[]
  /** Where each one on the pitch plays from now on, already with who comes on. */
  positions?: { playerId: string; position: string; slot?: number }[]
}

interface ChangingTeam {
  clubId: string
  state: TeamSubState
  players: Map<string, Player>
  injured: Set<string>
  sentOff: Set<string>
}

/** Applies in place what the manager asked for. Without permission for all of it, nothing changes. */
export function applyTeamChanges(
  { clubId, state, players, injured, sentOff }: ChangingTeam,
  { substitutions = [], positions }: TeamChanges,
  events: MatchEvent[],
  minute: number,
): MatchEvent[] {
  const left = countChangesLeft(state, events, clubId, minute)
  if (substitutions.length > left.substitutions)
    throw new LocalizedError(
      localized('errors.maxSubstitutions'),
      'Maximum substitutions reached',
    )
  if (substitutions.length > 0 && !left.canStop)
    throw new LocalizedError(localized('errors.maxStops'), 'Maximum substitution stops reached')

  let lineup = [...state.lineup]
  const bench = [...state.bench]
  const changes = substitutions.map(({ outgoingPlayerId, incomingPlayerId }): MatchEvent => {
    const lineupIndex = lineup.findIndex((entry) => entry.playerId === outgoingPlayerId)
    const entry = lineup[lineupIndex]
    if (!entry) throw new Error(`Player ${outgoingPlayerId} is not in the lineup`)
    if (sentOff.has(outgoingPlayerId))
      throw new LocalizedError(
        localized('errors.sentOffPlayer'),
        'A sent-off player cannot be replaced',
      )
    const benchIndex = bench.findIndex(
      (item) => (typeof item === 'string' ? item : item.id) === incomingPlayerId,
    )
    if (benchIndex < 0)
      throw new Error(`Player ${incomingPlayerId} is not on the substitutes bench`)
    const incoming = players.get(incomingPlayerId)
    const outgoing = players.get(outgoingPlayerId)
    if (!incoming || !outgoing) throw new Error('Both players must be included in the match input')
    if (injured.has(incomingPlayerId))
      throw new LocalizedError(
        localized('errors.injuredSubstitute'),
        'An injured player cannot be substituted on',
      )

    lineup[lineupIndex] = {
      ...entry,
      playerId: incomingPlayerId,
      ...(entry.player ? { player: incoming } : {}),
    }
    bench.splice(benchIndex, 1)
    return {
      minute,
      type: 'substitution',
      playerId: incomingPlayerId,
      relatedPlayerId: outgoingPlayerId,
      clubId,
      description: `Substitution: ${incoming.name} comes on for ${outgoing.name}.`,
    }
  })

  if (positions) {
    const places = new Map(positions.map((place) => [place.playerId, place]))
    const takenSlots = new Set(positions.map(({ slot }) => slot))
    const active = lineup.filter(({ playerId }) => !playerId || !sentOff.has(playerId))
    if (
      places.size !== active.length ||
      active.some(({ playerId }) => !playerId || !places.has(playerId))
    )
      throw new Error('The positions do not match the players on the pitch')
    lineup = lineup.map((entry) => {
      const place = places.get(entry.playerId ?? '')
      const next = { ...entry }
      // Whoever was sent off leaves the spot to someone else
      if (place || takenSlots.has(next.slot)) delete next.slot
      return place ? { ...next, ...place } : next
    })
  }

  state.lineup.splice(0, state.lineup.length, ...lineup)
  state.bench.splice(0, state.bench.length, ...bench)
  state.subsMade += changes.length
  return changes
}

/**
 * Evaluates and performs substitutions for a team based on injuries and fatigue.
 * Modifies the teamState in place and returns any substitution events.
 */
export function processSubstitutions(
  minute: number,
  clubId: string,
  teamState: TeamSubState,
  playersMap: Map<string, Player>,
  injuredPlayerIds: Set<string>,
  sentOffPlayerIds: Set<string>,
): MatchEvent[] {
  const events: MatchEvent[] = []

  // Calculate how many subs we can still make
  const subsAvailable = teamState.maxSubs - teamState.subsMade
  if (subsAvailable <= 0) return events

  // Identify candidates for substitution
  interface SubCandidate {
    lineupIndex: number
    entry: LineupEntry
    player: Player
    reason: 'injury' | 'fatigue'
    priority: number
  }

  const candidates: SubCandidate[] = []

  for (let i = 0; i < teamState.lineup.length; i++) {
    const entry = teamState.lineup[i]
    if (!entry) continue

    const playerId = (entry as { playerId?: string }).playerId ?? entry.player?.id
    const player = (playerId ? playersMap.get(playerId) : undefined) ?? entry.player
    // A sent-off player cannot be replaced: the team stays one short
    if (!player || sentOffPlayerIds.has(player.id)) continue

    if (injuredPlayerIds.has(player.id)) {
      candidates.push({
        lineupIndex: i,
        entry,
        player,
        reason: 'injury',
        priority: 100, // Highest priority
      })
    } else if (player.fitness < 50 && minute > 55) {
      // The lower the fitness, the higher the priority
      // Usually, fatigue subs happen in the second half
      candidates.push({
        lineupIndex: i,
        entry,
        player,
        reason: 'fatigue',
        priority: 100 - player.fitness,
      })
    }
  }

  // Sort candidates by priority (descending)
  candidates.sort((a, b) => b.priority - a.priority)

  for (const candidate of candidates) {
    if (teamState.subsMade >= teamState.maxSubs) break
    if (teamState.bench.length === 0) break

    // Find best substitute for the position
    let bestSubIndex = -1
    let bestSubScore = -1

    for (let i = 0; i < teamState.bench.length; i++) {
      const benchItem = teamState.bench[i]
      if (!benchItem) continue
      const subPlayer =
        (typeof benchItem === 'string' ? playersMap.get(benchItem) : (benchItem as Player)) ??
        playersMap.get((benchItem as { id: string }).id)
      if (!subPlayer) continue

      // Can't sub an injured player on
      if (injuredPlayerIds.has(subPlayer.id)) continue

      // Find familiarity with candidate's position
      const posFam = subPlayer.positions.find((p) => p.code === candidate.entry.position)
      // Baseline penalty for wrong position; goalkeepers and outfielders only swap as a last resort
      const crossesGoalLine =
        subPlayer.positions.some((p) => p.code === 'GK') !== (candidate.entry.position === 'GK')
      const familiarity = posFam ? posFam.familiarity : crossesGoalLine ? 1 : 10

      // Combine familiarity and fitness to get a score
      const score = familiarity * (subPlayer.fitness / 100)

      if (score > bestSubScore) {
        bestSubScore = score
        bestSubIndex = i
      }
    }

    if (bestSubIndex !== -1) {
      const benchItem = teamState.bench[bestSubIndex]
      if (!benchItem) continue
      const subIn =
        (typeof benchItem === 'string' ? playersMap.get(benchItem) : (benchItem as Player)) ??
        playersMap.get((benchItem as { id: string }).id)
      if (!subIn) continue

      // Perform substitution
      teamState.lineup[candidate.lineupIndex] = {
        ...candidate.entry,
        // A copy, so the lineup does not follow the live player's fitness
        player: { ...subIn },
        playerId: subIn.id,
      }

      // Remove from bench
      teamState.bench.splice(bestSubIndex, 1)
      teamState.subsMade++

      // Generate event
      const reasonText = candidate.reason === 'injury' ? 'due to injury' : 'for fresh legs'
      events.push({
        minute,
        type: 'substitution',
        playerId: subIn.id, // The player coming ON
        relatedPlayerId: candidate.player.id,
        clubId,
        description: `Substitution: ${subIn.name} comes on for ${candidate.player.name} ${reasonText}.`,
      })
    }
  }

  return events
}
