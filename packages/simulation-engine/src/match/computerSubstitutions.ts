import type { MatchEvent, Player, PositionCode } from '@eleven/shared-types'
import { hashSeed } from '../transfer/dates'
import { SeededRandom } from '../utils/rng'
import { abilityAt } from './strength'
import type { TeamSubState } from './substitutions'
import { familiarityAt } from './tactics'

/** Points of ability that a coach accepts to lose for fresh legs, and with the match decided. */
const ACCEPTED_LOSS = 8
const ACCEPTED_LOSS_WHEN_DECIDED = 16
const DECIDED_BY = 3
/** What weighs in who leaves, in points of ability. */
const BOOKED = 3
const HUNCH = 6
const EXTRA_TIME_CHANGE = 98

const DEFENDERS: PositionCode[] = ['CB', 'LB', 'RB', 'LWB', 'RWB']
const FORWARDS: PositionCode[] = ['LW', 'RW', 'CF', 'ST', 'CAM']

const between = (rng: SeededRandom, from: number, to: number) =>
  from + Math.floor(rng.next() * (to - from + 1))

/**
 * Minutes in which a coach of the computer changes the team, one for each player: three to five
 * changes in up to three stops, and another one if there is extra time.
 */
export function plannedChanges(clubId: string, seed: number): number[] {
  const rng = new SeededRandom(hashSeed(`${seed}:${clubId}:changes`))
  const roll = rng.next()
  const count = roll < 0.15 ? 3 : roll < 0.45 ? 4 : 5
  const stops = [
    rng.next() < 0.25 ? 46 : between(rng, 56, 66),
    between(rng, 67, 76),
    between(rng, 77, 87),
  ]
  const minutes = Array.from({ length: count }, (_, index) => stops[index % stops.length]!)
  return [...minutes.sort((a, b) => a - b), EXTRA_TIME_CHANGE]
}

interface ChangeContext {
  minute: number
  clubId: string
  /** Goals of advantage, negative when losing. */
  lead: number
  seed: number
  players: Map<string, Player>
  /** Who cannot leave or come on: injured, sent off or already changed. */
  unavailable: Set<string>
  booked: Set<string>
}

/** How much the coach wants to change someone of this position with this score. */
function urgency(position: PositionCode, lead: number): number {
  if (DEFENDERS.includes(position)) return lead < 0 ? -2 : -4
  if (FORWARDS.includes(position)) return lead < 0 ? 4 : 2
  return 1
}

/**
 * Makes one change of a club of the computer, in place: who is tired, booked or below who waits on
 * the bench leaves for someone who knows the position. Without a sensible change there is none.
 */
export function makeComputerChange(
  team: TeamSubState,
  { minute, clubId, lead, seed, players, unavailable, booked }: ChangeContext,
): MatchEvent | undefined {
  if (team.subsMade >= team.maxSubs) return undefined
  const rng = new SeededRandom(hashSeed(`${seed}:${clubId}:${minute}:${team.subsMade}`))
  const accepted = Math.abs(lead) >= DECIDED_BY ? ACCEPTED_LOSS_WHEN_DECIDED : ACCEPTED_LOSS
  const bench = team.bench.flatMap((item) => {
    const player = players.get(typeof item === 'string' ? item : item.id)
    return player && !unavailable.has(player.id) ? [player] : []
  })

  let best: { index: number; incoming: Player; outgoing: Player; score: number } | undefined
  team.lineup.forEach(({ playerId, player, position: code }, index) => {
    const position = code as PositionCode
    const outgoing = players.get(playerId ?? player?.id ?? '')
    if (position === 'GK' || !outgoing || unavailable.has(outgoing.id)) return
    const current = abilityAt(outgoing, position)
    const hunch = rng.next() * HUNCH
    for (const incoming of bench) {
      if (familiarityAt(incoming, position) === 0) continue
      const gain = abilityAt(incoming, position) - current
      if (gain < -accepted) continue
      const score =
        gain + urgency(position, lead) + (booked.has(outgoing.id) ? BOOKED : 0) + hunch
      if (!best || score > best.score) best = { index, incoming, outgoing, score }
    }
  })
  if (!best) return undefined

  const { index, incoming, outgoing } = best
  team.lineup[index] = { ...team.lineup[index]!, player: { ...incoming }, playerId: incoming.id }
  team.bench.splice(
    team.bench.findIndex((item) => (typeof item === 'string' ? item : item.id) === incoming.id),
    1,
  )
  team.subsMade++
  return {
    minute,
    type: 'substitution',
    playerId: incoming.id,
    relatedPlayerId: outgoing.id,
    clubId,
    description: `Substitution: ${incoming.name} comes on for ${outgoing.name}.`,
  }
}
