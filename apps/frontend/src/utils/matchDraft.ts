import type {
  Formation,
  LineupEntry,
  Player,
  PositionCode,
  TacticalSetup,
} from '@eleven/shared-types'
import { rearrangeLineup, type TeamUpdate } from '@eleven/simulation-engine'
import { placeOnFormation } from '@/utils/matchPitchSlots'
import { FIELD_ZONES, bestPositionFor, findNearestZone, formationSlots } from '@/utils/tacticsZones'

export interface DraftEntry {
  playerId: string
  position: PositionCode
  slot: number
}

/** What the manager is planning in the middle of a match, before the team hears about it. */
export interface MatchDraft extends Pick<TacticalSetup, 'formation' | 'style' | 'instructions'> {
  /** Only who is on the pitch: whoever was sent off is not here. */
  lineup: DraftEntry[]
  swaps: PlannedSwap[]
}

export interface PlannedSwap {
  incomingPlayerId: string
  outgoingPlayerId: string
}

const isInZone = (slot: number | undefined, position: string) =>
  slot !== undefined && FIELD_ZONES[slot]?.positions.includes(position as PositionCode) === true

/** The lineup already tells the zone of the pitch of each one, as chosen in the tactics screen. */
export function hasZones(lineup: LineupEntry[]): boolean {
  const slots = new Set(lineup.map(({ slot }) => slot))
  return slots.size === lineup.length && lineup.every((entry) => isInZone(entry.slot, entry.position))
}

/** The zone of the pitch of each player, which a lineup chosen by the game does not have. */
export function toZones(lineup: LineupEntry[], formation: Formation): DraftEntry[] {
  const entries = lineup.flatMap(({ playerId, position, slot }) =>
    playerId ? [{ playerId, position: position as PositionCode, slot: slot ?? -1 }] : [],
  )
  if (hasZones(lineup)) return entries
  const placement = placeOnFormation(
    entries.map(({ position }) => position),
    formation,
  )
  const occupied = new Set<number>()
  return entries.map(({ playerId, position }, index) => {
    const point = formationSlots(formation)[placement[index] ?? index] ?? { x: 50, y: 50 }
    const zone = findNearestZone(position, point, occupied)!
    occupied.add(zone.slot)
    return {
      playerId,
      position: zone.positions.includes(position) ? position : zone.positions[0]!,
      slot: zone.slot,
    }
  })
}

/** The zones of who is still on the pitch. */
export function activeZones(
  { lineup, formation }: Pick<TacticalSetup, 'lineup' | 'formation'>,
  sentOffIds: Set<string>,
): DraftEntry[] {
  const active = lineup.filter(({ playerId }) => playerId && !sentOffIds.has(playerId))
  // Whoever was sent off may no longer have a zone, but keeps his place in the formation
  return hasZones(active)
    ? toZones(active, formation)
    : toZones(lineup, formation).filter(({ playerId }) => !sentOffIds.has(playerId))
}

export function createDraft(tactics: TacticalSetup, sentOffIds: Set<string>): MatchDraft {
  return {
    formation: tactics.formation,
    style: tactics.style,
    instructions: [...tactics.instructions],
    lineup: activeZones(tactics, sentOffIds),
    swaps: [],
  }
}

/** Who comes on for whom, keeping the pairs already planned that still make sense. */
function matchSwaps(before: MatchDraft, lineup: DraftEntry[], starterIds: Set<string>) {
  const onPitch = new Set(lineup.map(({ playerId }) => playerId))
  const incoming = [...onPitch].filter((id) => !starterIds.has(id))
  const outgoing = new Set([...starterIds].filter((id) => !onPitch.has(id)))
  const kept = before.swaps.filter(
    (swap) =>
      incoming.includes(swap.incomingPlayerId) && outgoing.delete(swap.outgoingPlayerId),
  )
  const unpaired = incoming.filter(
    (id) => !kept.some(({ incomingPlayerId }) => incomingPlayerId === id),
  )
  const left = [...outgoing]
  return [
    ...kept,
    ...unpaired.map((incomingPlayerId, index) => ({
      incomingPlayerId,
      outgoingPlayerId: left[index]!,
    })),
  ]
}

/**
 * Puts a player in a zone of the pitch. Who was there takes the place the player leaves or, when
 * he comes from the bench, leaves the match. An empty zone is only for who is already playing.
 */
export function placePlayer(
  draft: MatchDraft,
  playerId: string,
  slot: number,
  players: Map<string, Player>,
  starterIds: Set<string>,
): MatchDraft {
  const own = draft.lineup.find((entry) => entry.playerId === playerId)
  const occupant = draft.lineup.find((entry) => entry.slot === slot)
  if (own === occupant) return draft

  const moveTo = (entry: DraftEntry, target: number): DraftEntry => {
    const positions = FIELD_ZONES[target]?.positions ?? [entry.position]
    const player = players.get(entry.playerId)
    return {
      playerId: entry.playerId,
      slot: target,
      position: positions.includes(entry.position)
        ? entry.position
        : player
          ? bestPositionFor(player, positions)
          : positions[0]!,
    }
  }
  const lineup = draft.lineup.map((entry) => {
    if (own && entry === own) return moveTo(entry, slot)
    if (occupant && entry === occupant) return own ? moveTo(entry, own.slot) : { ...entry, playerId }
    return entry
  })
  return { ...draft, lineup, swaps: matchSwaps(draft, lineup, starterIds) }
}

export function undoSwap(draft: MatchDraft, swap: PlannedSwap): MatchDraft {
  return {
    ...draft,
    lineup: draft.lineup.map((entry) =>
      entry.playerId === swap.incomingPlayerId
        ? { ...entry, playerId: swap.outgoingPlayerId }
        : entry,
    ),
    swaps: draft.swaps.filter((planned) => planned !== swap),
  }
}

/** With someone sent off, the place left empty is the one that suits the others least. */
export function changeFormation(
  draft: MatchDraft,
  formation: Formation,
  players: Map<string, Player>,
  sentOffEntries: LineupEntry[],
): MatchDraft {
  const sentOffIds = new Set(sentOffEntries.map(({ playerId }) => playerId ?? ''))
  const arranged = rearrangeLineup(
    [...draft.lineup, ...sentOffEntries],
    players,
    sentOffIds,
    formation,
  )
  return {
    ...draft,
    formation,
    lineup: toZones(arranged, formation).filter(({ playerId }) => !sentOffIds.has(playerId)),
  }
}

export function setPosition(draft: MatchDraft, slot: number, position: PositionCode): MatchDraft {
  if (!isInZone(slot, position)) return draft
  return {
    ...draft,
    lineup: draft.lineup.map((entry) => (entry.slot === slot ? { ...entry, position } : entry)),
  }
}

export function isSameDraft(a: MatchDraft, b: MatchDraft): boolean {
  const describe = ({ formation, style, instructions, lineup }: MatchDraft) =>
    JSON.stringify([
      formation,
      style,
      [...instructions].sort(),
      lineup
        .map(({ playerId, position, slot }) => [playerId, position, slot])
        .sort(([x], [y]) => String(x).localeCompare(String(y))),
    ])
  return describe(a) === describe(b)
}

export function toTeamUpdate({
  formation,
  style,
  instructions,
  lineup,
  swaps,
}: MatchDraft): TeamUpdate {
  return { formation, style, instructions, substitutions: swaps, positions: lineup }
}
