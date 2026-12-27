import type { Club, Player, PositionCode } from '@eleven/shared-types'
import { calculateAbility, getMainPosition } from '../match/strength'
import { hashSeed } from '../transfer/dates'
import { SeededRandom } from '../utils/rng'

/** The first choices of each position, who a signing has to beat. */
const FIRST_CHOICES = 2
const MAX_PER_POSITION = 2
/** Players of much bigger clubs would not come. */
const MAX_REPUTATION_GAP = 6
const YOUNG_UNTIL = 23
const OLD_FROM = 32

export interface SigningSuggestionsInput {
  club: Club
  clubs: Club[]
  players: Player[]
  budget: number
  judgingAbility: number
  /** Changes the scout's opinions; the same key gives the same list. */
  key: string
  count: number
}

export interface SigningSuggestion {
  player: Player
  position: PositionCode
}

/** Players within the budget who, in the scout's opinion, would improve the squad. */
export function suggestSignings(input: SigningSuggestionsInput): SigningSuggestion[] {
  const { club, budget, judgingAbility, key, count } = input
  const reputations = new Map(input.clubs.map(({ id, reputation }) => [id, reputation]))
  const squad = input.players.filter((player) => player.clubId === club.id && !player.retired)
  if (squad.length === 0) return []
  const abilities = new Map<PositionCode, number[]>()
  for (const player of squad) {
    const code = getMainPosition(player)
    abilities.set(code, [...(abilities.get(code) ?? []), calculateAbility(player)])
  }
  const squadAverage =
    [...abilities.values()].flat().reduce((sum, ability) => sum + ability, 0) / squad.length
  const levelToBeat = (code: PositionCode) => {
    const best = (abilities.get(code) ?? []).sort((a, b) => b - a).slice(0, FIRST_CHOICES)
    // A position short of players is judged as if somebody below the average were there
    while (best.length < FIRST_CHOICES) best.push(squadAverage - 8)
    return best.reduce((sum, ability) => sum + ability, 0) / FIRST_CHOICES
  }
  const targets = new Map<PositionCode, number>()

  const ranked = input.players
    .filter(
      (player) =>
        !player.retired &&
        player.clubId !== club.id &&
        player.value <= budget &&
        (reputations.get(player.clubId ?? '') ?? 0) <= club.reputation + MAX_REPUTATION_GAP,
    )
    .map((player) => {
      const position = getMainPosition(player)
      if (!targets.has(position)) targets.set(position, levelToBeat(position))
      const roll = new SeededRandom(hashSeed(`${key}:${player.id}`)).next()
      const misjudgment = (roll - 0.5) * (100 - judgingAbility) * 0.2
      const gain = calculateAbility(player) + misjudgment - targets.get(position)!
      const age = player.age <= YOUNG_UNTIL ? 2 : player.age >= OLD_FROM ? -4 : 0
      return { player, position, gain, score: gain + age }
    })
    .filter(({ gain }) => gain > 0)
    .sort((a, b) => b.score - a.score)

  const chosen: SigningSuggestion[] = []
  const perPosition = new Map<PositionCode, number>()
  for (const { player, position } of ranked) {
    if (chosen.length >= count) break
    const already = perPosition.get(position) ?? 0
    if (already >= MAX_PER_POSITION) continue
    perPosition.set(position, already + 1)
    chosen.push({ player, position })
  }
  return chosen
}
