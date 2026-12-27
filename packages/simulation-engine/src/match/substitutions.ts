import type { Player, LineupEntry, MatchEvent } from '@eleven/shared-types'

export interface TeamSubState {
  lineup: LineupEntry[]
  bench: (Player | string)[]
  subsMade: number
  maxSubs: number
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
