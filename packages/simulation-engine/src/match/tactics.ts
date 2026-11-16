import type {
  TacticalStyle,
  TacticalInstruction,
  Formation,
  Player,
  PositionCode,
  TacticalSetup,
} from '@eleven/shared-types'

export interface TacticalModifiers {
  possessionBonus: number
  attackBonus: number
  defenseBonus: number
  counterAttackProbability: number
  pressingIntensity: number
  fatigueRate: number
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
        modifiers.defenseBonus += 0.1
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

  // Apply formation modifiers (general structural bonuses)
  switch (formation) {
    case '3-5-2':
      modifiers.possessionBonus += 0.1
      modifiers.attackBonus += 0.1
      modifiers.defenseBonus -= 0.05
      break
    case '5-4-1':
      modifiers.defenseBonus += 0.25
      modifiers.attackBonus -= 0.2
      modifiers.possessionBonus -= 0.1
      break
    case '4-3-3':
      modifiers.attackBonus += 0.15
      modifiers.defenseBonus -= 0.1
      modifiers.possessionBonus += 0.05
      break
    case '4-4-2':
    default:
      // Baseline, relatively balanced
      break
  }

  // Ensure modifiers don't go below 0
  modifiers.possessionBonus = Math.max(0.1, modifiers.possessionBonus)
  modifiers.attackBonus = Math.max(0.1, modifiers.attackBonus)
  modifiers.defenseBonus = Math.max(0.1, modifiers.defenseBonus)
  modifiers.pressingIntensity = Math.max(0.1, modifiers.pressingIntensity)
  modifiers.counterAttackProbability = Math.max(0.01, modifiers.counterAttackProbability)
  modifiers.fatigueRate = Math.max(0.1, modifiers.fatigueRate)

  return modifiers
}

const POSITION_CODES: PositionCode[] = [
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
]

export function playerRating(player: Player): number {
  const attributes = Object.values(player.attributes)
  const baseRating = attributes.reduce((total, value) => total + value, 0) / attributes.length
  return baseRating + (player.fitness - 75) * 0.1 + ((player.morale ?? 70) - 70) * 0.04
}

export function bestPosition(player: Player): PositionCode {
  return (
    [...player.positions]
      .filter((position) => POSITION_CODES.includes(position.code))
      .sort((a, b) => b.familiarity - a.familiarity)[0]?.code ?? 'CM'
  )
}

export function buildTactics(players: Player[]): TacticalSetup {
  const goalkeepers = players
    .filter((player) => bestPosition(player) === 'GK')
    .sort((a, b) => {
      const familiarity = (p: Player) =>
        p.positions.find((position) => position.code === 'GK')?.familiarity ?? 0
      return familiarity(b) - familiarity(a) || b.attributes.reflexes - a.attributes.reflexes
    })
  const goalkeeper =
    goalkeepers[0] ?? [...players].sort((a, b) => b.attributes.reflexes - a.attributes.reflexes)[0]
  const outfieldPlayers = players
    .filter((player) => player.id !== goalkeeper?.id)
    .sort((a, b) => playerRating(b) - playerRating(a))
  const starters = [...(goalkeeper ? [goalkeeper] : []), ...outfieldPlayers.slice(0, 10)]
  if (starters.length < 11) {
    throw new Error('Each club needs at least 11 players to simulate a match')
  }

  const startingIds = new Set(starters.map((player) => player.id))
  return {
    formation: '4-3-3',
    style: 'balanced',
    instructions: [],
    lineup: starters.map((player, index) => ({
      player,
      playerId: player.id,
      position:
        index === 0 && goalkeeper
          ? 'GK'
          : bestPosition(player) === 'GK'
            ? 'CM'
            : bestPosition(player),
      slot: index,
    })),
    substitutes: players
      .filter((player) => !startingIds.has(player.id))
      .sort((a, b) => playerRating(b) - playerRating(a))
      .slice(0, 7),
    players,
  }
}

export function createTeamMatchInput(
  clubId: string,
  roster: Player[],
  tacticsOverride?: TacticalSetup | null,
): { clubId: string; tactics: TacticalSetup; players: Player[] } {
  const availablePlayers = roster.filter(
    (player) =>
      player.clubId === clubId &&
      !player.injuryMatchesRemaining &&
      !player.suspensionMatchesRemaining,
  )
  if (availablePlayers.length < 11) {
    throw new Error(`Club "${clubId}" has fewer than 11 available players`)
  }
  const tactics = tacticsOverride ?? buildTactics(availablePlayers)
  return { clubId, tactics, players: availablePlayers }
}
