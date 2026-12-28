import { getSuspension } from '../competition/discipline'
import { DEFAULT_FORMATION } from '../constants'
import { withinForeignerLimit, type ForeignerRule } from './foreigners'
import { abilityAt, positionDistance } from './strength'
import type {
  TacticalStyle,
  TacticalInstruction,
  Formation,
  Player,
  PlayerPosition,
  PositionCode,
  TacticalSetup,
} from '@eleven/shared-types'
import { LocalizedError, localized } from '../utils/localized'

const BENCH_SIZE = 7

export interface TacticalModifiers {
  possessionBonus: number
  attackBonus: number
  defenseBonus: number
  counterAttackProbability: number
  pressingIntensity: number
  fatigueRate: number
}

const FORMATION_BONUS: Record<Formation, { attack: number; defense: number; possession: number }> = {
  '4-3-3': { attack: 0.15, defense: -0.1, possession: 0.05 },
  '4-2-3-1': { attack: 0.12, defense: -0.08, possession: 0.05 },
  '4-4-2': { attack: 0.12, defense: -0.07, possession: 0 },
  '3-5-2': { attack: 0.17, defense: -0.1, possession: 0.1 },
  '5-4-1': { attack: 0.09, defense: 0.04, possession: -0.05 },
}

/**
 * Maps tactical style, instructions, and formation to numerical modifiers
 * used during match simulation.
 */
export function getTacticalModifiers(
  style: TacticalStyle,
  instructions: TacticalInstruction[],
  formation: Formation
): TacticalModifiers {
  // Base modifiers
  const modifiers: TacticalModifiers = {
    possessionBonus: 1.0,
    attackBonus: 1.0,
    defenseBonus: 1.0,
    counterAttackProbability: 0.1,
    pressingIntensity: 1.0,
    fatigueRate: 1.0,
  }

  // Apply style modifiers
  switch (style) {
    case 'offensive':
      modifiers.attackBonus += 0.2
      modifiers.defenseBonus -= 0.1
      modifiers.possessionBonus += 0.05
      break
    case 'defensive':
      modifiers.attackBonus -= 0.15
      modifiers.defenseBonus += 0.2
      modifiers.possessionBonus -= 0.1
      break
    case 'balanced':
    default:
      break
  }

  // Apply instruction modifiers
  for (const instruction of instructions) {
    switch (instruction) {
      case 'high_press':
        modifiers.pressingIntensity += 0.4
        modifiers.fatigueRate += 0.25
        modifiers.defenseBonus += 0.05
        modifiers.possessionBonus += 0.1
        break
      case 'long_ball':
        modifiers.possessionBonus -= 0.2
        modifiers.attackBonus += 0.1
        break
      case 'possession':
        modifiers.possessionBonus += 0.25
        modifiers.attackBonus -= 0.05
        modifiers.fatigueRate += 0.05
        modifiers.defenseBonus += 0.05 // Holding ball prevents attacks
        break
      case 'counter_attack':
        modifiers.counterAttackProbability += 0.25
        modifiers.defenseBonus += 0.06
        modifiers.possessionBonus -= 0.15
        break
      case 'high_defensive_line':
        modifiers.attackBonus += 0.15
        modifiers.pressingIntensity += 0.2
        modifiers.defenseBonus -= 0.15 // Vulnerable to through balls/long balls
        break
      case 'low_defensive_line':
        modifiers.defenseBonus += 0.2
        modifiers.attackBonus -= 0.15
        modifiers.pressingIntensity -= 0.2
        break
    }
  }

  // The positions already make a shape more or less offensive; this is only what it adds to them
  const shape = FORMATION_BONUS[formation] ?? FORMATION_BONUS['4-4-2']!
  modifiers.attackBonus += shape.attack
  modifiers.defenseBonus += shape.defense
  modifiers.possessionBonus += shape.possession

  // Ensure modifiers don't go below 0
  modifiers.possessionBonus = Math.max(0.1, modifiers.possessionBonus)
  modifiers.attackBonus = Math.max(0.1, modifiers.attackBonus)
  modifiers.defenseBonus = Math.max(0.1, modifiers.defenseBonus)
  modifiers.pressingIntensity = Math.max(0.1, modifiers.pressingIntensity)
  modifiers.counterAttackProbability = Math.max(0.01, modifiers.counterAttackProbability)
  modifiers.fatigueRate = Math.max(0.1, modifiers.fatigueRate)

  return modifiers
}

const POSITION_CODES = new Set<PositionCode>([
  'GK',
  'CB',
  'LB',
  'RB',
  'LWB',
  'RWB',
  'CDM',
  'CM',
  'LM',
  'RM',
  'CAM',
  'LW',
  'RW',
  'CF',
  'ST',
])

export function bestPosition(player: Player): PositionCode {
  // Asked thousands of times for each match, so it neither copies nor sorts
  let best: PlayerPosition | undefined
  for (const position of player.positions) {
    if (best && position.familiarity <= best.familiarity) continue
    if (POSITION_CODES.has(position.code)) best = position
  }
  return best?.code ?? 'CM'
}

/** Position of each lineup spot per formation, from the goalkeeper to the attack. */
export const FORMATION_POSITIONS: Record<string, PositionCode[]> = {
  '4-3-3': ['GK', 'LB', 'CB', 'CB', 'RB', 'CM', 'CDM', 'CM', 'LW', 'ST', 'RW'],
  '4-4-2': ['GK', 'LB', 'CB', 'CB', 'RB', 'LM', 'CM', 'CM', 'RM', 'ST', 'ST'],
  '3-5-2': ['GK', 'CB', 'CB', 'CB', 'LWB', 'CM', 'CDM', 'CM', 'RWB', 'ST', 'ST'],
  '4-2-3-1': ['GK', 'LB', 'CB', 'CB', 'RB', 'CDM', 'CM', 'LW', 'CAM', 'RW', 'ST'],
  '5-4-1': ['GK', 'LWB', 'CB', 'CB', 'CB', 'RWB', 'LM', 'CM', 'CM', 'RM', 'ST'],
}

export function familiarityAt(player: Player, position: string): number {
  return player.positions.find((item) => item.code === position)?.familiarity ?? 0
}

/** Picks the best starters for each spot of the formation, natural players first. */
export function buildTactics(
  players: Player[],
  formation: string = DEFAULT_FORMATION,
): TacticalSetup {
  if (players.length < 11) {
    throw new LocalizedError(
      localized('errors.fewPlayers'),
      'Each club needs at least 11 players to simulate a match',
    )
  }
  const positions = FORMATION_POSITIONS[formation] ?? FORMATION_POSITIONS[DEFAULT_FORMATION]!
  const goalkeeper = [...players].sort(
    (a, b) =>
      Number(bestPosition(b) === 'GK') - Number(bestPosition(a) === 'GK') ||
      familiarityAt(b, 'GK') - familiarityAt(a, 'GK') ||
      b.attributes.reflexes - a.attributes.reflexes,
  )[0]!

  const starters: Array<Player | undefined> = positions.map((_, index) =>
    index === 0 ? goalkeeper : undefined,
  )
  const usedIds = new Set([goalkeeper.id])
  const fillSpots = (isCandidate: (player: Player, position: PositionCode) => boolean) => {
    positions.forEach((position, index) => {
      if (starters[index]) return
      const player = pickReplacement(
        players.filter(
          (candidate) => !usedIds.has(candidate.id) && isCandidate(candidate, position),
        ),
        position,
      )
      if (!player) return
      starters[index] = player
      usedIds.add(player.id)
    })
  }
  fillSpots((player, position) => bestPosition(player) === position)
  fillSpots((player, position) => familiarityAt(player, position) > 0)
  fillSpots((player) => bestPosition(player) !== 'GK')
  fillSpots(() => true)

  return {
    formation,
    style: 'balanced',
    instructions: [],
    lineup: positions.flatMap((position, slot) => {
      const player = starters[slot]
      return player ? [{ player, playerId: player.id, position, slot }] : []
    }),
    substitutes: byAbilityToday(players.filter((player) => !usedIds.has(player.id))).slice(
      0,
      BENCH_SIZE,
    ),
    players,
  }
}

/** The best of who knows the position and, without any, the best of the others. */
function pickReplacement(candidates: Player[], position: string): Player | undefined {
  let best: { player: Player; knows: boolean; ability: number } | undefined
  for (const player of candidates) {
    const knows = familiarityAt(player, position) > 0
    if (best?.knows && !knows) continue
    const ability = abilityAt(player, position as PositionCode)
    if (!best || (knows && !best.knows) || ability > best.ability) best = { player, knows, ability }
  }
  return best?.player
}

const byAbilityToday = (players: Player[]): Player[] => {
  const abilities = new Map(
    players.map((player) => [player.id, abilityAt(player, bestPosition(player))]),
  )
  return [...players].sort((a, b) => abilities.get(b.id)! - abilities.get(a.id)!)
}

/** How well a position suits a player: what he knows and, without that, how close it is. */
function suitability(player: Player | undefined, position: PositionCode): number {
  if (!player) return 0
  const familiarity = familiarityAt(player, position)
  return familiarity || -10 * positionDistance(bestPosition(player), position)
}

/**
 * The same players in the positions of another formation, each one where he is most used to. The
 * place that whoever was sent off leaves empty is the one that suits the others least.
 */
export function rearrangeLineup(
  lineup: TacticalSetup['lineup'],
  players: Map<string, Player>,
  sentOffIds: Set<string>,
  formation: Formation,
): TacticalSetup['lineup'] {
  const positions = FORMATION_POSITIONS[formation]
  if (!positions || lineup.length !== positions.length) return lineup
  const idOf = (entry: TacticalSetup['lineup'][number]) => entry.playerId ?? entry.player?.id ?? ''
  const isKeeper = (entry: TacticalSetup['lineup'][number]) => entry.position === 'GK'
  const order = [
    ...lineup.filter(isKeeper),
    ...lineup.filter((entry) => !isKeeper(entry)),
  ]
  const score = (entry: number, spot: number) => {
    const { [entry]: item } = order
    if (!item || sentOffIds.has(idOf(item))) return 0
    return suitability(players.get(idOf(item)), positions[spot]!)
  }
  // Swaps two players while that suits the team better, always leaving the goalkeeper in goal
  const spots = order.map((_, index) => index)
  for (let improved = true; improved; ) {
    improved = false
    for (let a = 1; a < spots.length; a++) {
      for (let b = a + 1; b < spots.length; b++) {
        const now = score(a, spots[a]!) + score(b, spots[b]!)
        if (score(a, spots[b]!) + score(b, spots[a]!) <= now) continue
        ;[spots[a], spots[b]] = [spots[b]!, spots[a]!]
        improved = true
      }
    }
  }
  return order
    .map((entry, index) => ({ entry, spot: spots[index]! }))
    .sort((a, b) => a.spot - b.spot)
    .map(({ entry, spot }) => {
      const moved = { ...entry, position: positions[spot]! }
      delete moved.slot // It pointed to a place of the previous formation
      return moved
    })
}

/**
 * Revalidates a saved setup against the players who can actually play: starters who are
 * injured, suspended or no longer at the club give way to the best available option for
 * their position, and unavailable substitutes leave the bench. Free places on the bench go to
 * a goalkeeper, when there is none, and then to the best players left.
 */
export function replaceUnavailablePlayers(
  tactics: TacticalSetup,
  availablePlayers: Player[],
): TacticalSetup {
  const availableById = new Map(availablePlayers.map((player) => [player.id, player]))
  const starterId = (entry: TacticalSetup['lineup'][number]) => entry.playerId ?? entry.player?.id
  const usedIds = new Set(
    tactics.lineup.map(starterId).filter((id): id is string => !!id && availableById.has(id)),
  )
  const bench = tactics.substitutes
    .map((item) => availableById.get(typeof item === 'string' ? item : item.id))
    .filter((player): player is Player => player !== undefined && !usedIds.has(player.id))

  const lineup = tactics.lineup.flatMap((entry) => {
    const id = starterId(entry)
    const current = id ? availableById.get(id) : undefined
    const player =
      current ??
      pickReplacement(
        availablePlayers.filter((candidate) => !usedIds.has(candidate.id)),
        entry.position,
      )
    if (!player) return []
    usedIds.add(player.id)
    return [{ ...entry, player, playerId: player.id }]
  })

  const remainingBench = bench.filter((player) => !usedIds.has(player.id))
  const benchIds = new Set(remainingBench.map((player) => player.id))
  const isGoalkeeper = (player: Player) => bestPosition(player) === 'GK'
  const backupGoalkeeper = remainingBench.some(isGoalkeeper)
    ? undefined
    : byAbilityToday(
        availablePlayers.filter((player) => !usedIds.has(player.id) && isGoalkeeper(player)),
      )[0]
  const benchFillers = byAbilityToday(
    availablePlayers.filter((player) => !usedIds.has(player.id) && !benchIds.has(player.id)),
  )
    .sort((a, b) => Number(b === backupGoalkeeper) - Number(a === backupGoalkeeper))
    .slice(0, Math.max(0, BENCH_SIZE - remainingBench.length))

  return {
    ...tactics,
    lineup,
    substitutes: [...remainingBench, ...benchFillers],
    players: availablePlayers,
  }
}

/** A setup without a lineup still carries the chosen formation, style and instructions. */
function resolveTactics(players: Player[], saved?: TacticalSetup | null): TacticalSetup {
  if (!saved) return buildTactics(players)
  if (saved.lineup.length > 0) return replaceUnavailablePlayers(saved, players)
  return {
    ...buildTactics(players, saved.formation),
    ...(saved.computerStyle ? { computerStyle: saved.computerStyle } : {}),
    style: saved.style,
    instructions: saved.instructions,
  }
}

/** Who the manager chose first, then his bench, and then the best of the others. */
function byPreference(players: Player[], tactics: TacticalSetup | null | undefined): Player[] {
  const chosen = [
    ...(tactics?.lineup ?? []).map((entry) => entry.playerId ?? entry.player?.id),
    ...(tactics?.substitutes ?? []).map((item) => (typeof item === 'string' ? item : item.id)),
  ]
  const order = new Map(chosen.map((id, index) => [id, index]))
  const ranked = byAbilityToday(players)
  // Without a goalkeeper among those who can always play, the best of the foreign ones comes first
  const keeper = ranked.find((player) => bestPosition(player) === 'GK')
  const place = (player: Player) =>
    order.get(player.id) ?? (player === keeper ? order.size : order.size + 1)
  return ranked.sort((a, b) => place(a) - place(b))
}

export function createTeamMatchInput(
  clubId: string,
  roster: Player[],
  competitionId: string,
  tacticsOverride?: TacticalSetup | null,
  foreigners?: ForeignerRule,
): { clubId: string; tactics: TacticalSetup; players: Player[] } {
  const allowed = roster.filter(
    (player) => player.clubId === clubId && getSuspension(player, competitionId) === 0,
  )
  const fit = allowed.filter((player) => !player.injuryMatchesRemaining)
  // Without eleven fit players, who is closest to recovering plays hurt
  const hurt = allowed
    .filter((player) => player.injuryMatchesRemaining)
    .sort((a, b) => a.injuryMatchesRemaining! - b.injuryMatchesRemaining!)
  const able = [...fit, ...hurt.slice(0, Math.max(0, 11 - fit.length))]
  const availablePlayers = foreigners
    ? withinForeignerLimit(byPreference(able, tacticsOverride), foreigners)
    : able
  if (availablePlayers.length < 11) {
    throw new LocalizedError(
      localized('errors.fewPlayers'),
      `Club "${clubId}" has fewer than 11 available players`,
    )
  }
  const tactics = resolveTactics(availablePlayers, tacticsOverride)
  return { clubId, tactics, players: availablePlayers }
}
