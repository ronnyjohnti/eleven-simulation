import type { Match, PenaltyKick, PenaltyShootout, Player, TacticalSetup } from '@eleven/shared-types'
import { SeededRandom } from '../utils/rng'

const REGULAR_KICKS = 5
const AVERAGE_SKILL = 50
const BASE_CHANCE = 0.76
const MIN_CHANCE = 0.6
const MAX_CHANCE = 0.92
const SHOOTOUT_SEED = 0x9e3779b9

interface Taker {
  playerId?: string
  chance: number
}

const penaltySkill = ({ attributes }: Player) =>
  attributes.finishing * 0.6 + attributes.technique * 0.4

/** Who finished the match, the best takers first and the goalkeeper last. */
function penaltySquad(
  tactics: TacticalSetup | undefined,
  players: Map<string, Player>,
  sentOff: Set<string>,
) {
  const onPitch = (tactics?.lineup ?? []).flatMap((entry) => {
    const id = entry.playerId ?? entry.player?.id
    const player = id ? (players.get(id) ?? entry.player) : undefined
    return player && !sentOff.has(player.id) ? [{ player, isKeeper: entry.position === 'GK' }] : []
  })
  return {
    keeper: onPitch.find(({ isKeeper }) => isKeeper)?.player,
    takers: onPitch
      .sort(
        (a, b) =>
          Number(a.isKeeper) - Number(b.isKeeper) || penaltySkill(b.player) - penaltySkill(a.player),
      )
      .map(({ player }) => player),
  }
}

function takersAgainst(takers: Player[], keeper: Player | undefined): Taker[] {
  if (takers.length === 0) return [{ chance: BASE_CHANCE }]
  const saving = ((keeper?.attributes.reflexes ?? AVERAGE_SKILL) - AVERAGE_SKILL) / 500
  return takers.map((player) => ({
    playerId: player.id,
    chance: Math.min(
      MAX_CHANCE,
      Math.max(MIN_CHANCE, BASE_CHANCE + (penaltySkill(player) - AVERAGE_SKILL) / 400 - saving),
    ),
  }))
}

/** Five kicks each, stopping when one side cannot be caught, and then sudden death. */
export function simulateShootout(
  match: Pick<Match, 'seed' | 'tactics' | 'events'>,
  players: Player[] = [],
): PenaltyShootout {
  const rng = new SeededRandom(match.seed ^ SHOOTOUT_SEED)
  const playersById = new Map(players.map((player) => [player.id, player]))
  const sentOff = new Set(
    (match.events ?? []).flatMap(({ type, playerId }) => (type === 'red_card' && playerId ? [playerId] : [])),
  )
  const home = penaltySquad(match.tactics?.home, playersById, sentOff)
  const away = penaltySquad(match.tactics?.away, playersById, sentOff)
  const takers = {
    home: takersAgainst(home.takers, away.keeper),
    away: takersAgainst(away.takers, home.keeper),
  }
  const order = rng.next() < 0.5 ? (['home', 'away'] as const) : (['away', 'home'] as const)
  const score = { home: 0, away: 0 }
  const taken = { home: 0, away: 0 }
  const kicks: PenaltyKick[] = []

  const isDecided = () => {
    if (taken.home >= REGULAR_KICKS && taken.away >= REGULAR_KICKS) {
      return taken.home === taken.away && score.home !== score.away
    }
    const best = (side: 'home' | 'away') => score[side] + REGULAR_KICKS - taken[side]
    return score.home > best('away') || score.away > best('home')
  }

  while (!isDecided()) {
    const side = order[kicks.length % 2]!
    const taker = takers[side][taken[side] % takers[side].length]!
    const scored = rng.next() < taker.chance
    taken[side]++
    if (scored) score[side]++
    kicks.push({ side, scored, ...(taker.playerId ? { playerId: taker.playerId } : {}) })
  }
  return { ...score, kicks }
}
