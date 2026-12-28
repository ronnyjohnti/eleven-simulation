import { DEFAULT_FORMATION } from '@eleven/simulation-engine'
import type { Player, TacticalSetup } from '@eleven/shared-types'
import { getClubTactics } from '@/db/repositories/tacticsRepo'
import type { SaveDatabase } from '@/db/saveDatabase'

/** Tactics of saves from before they had a table; a worker cannot read them by itself. */
export const readOlderSetup = (clubId: string) => localStorage.getItem(`eleven:tactics:${clubId}`)

/** The setup the manager saved, when its players are still in the squad. */
export async function getSavedTactics(
  db: SaveDatabase,
  clubId: string,
  players: Player[],
  olderSetup: string | null,
): Promise<TacticalSetup | null> {
  const playerMap = new Map(players.map((player) => [player.id, player]))

  // Formation, style and instructions are kept even when there is no usable lineup
  let withoutLineup: TacticalSetup | null = null

  // 1. Try Dexie table first
  try {
    const record = await getClubTactics(db, clubId)
    if (record) {
      withoutLineup = {
        formation: record.formation ?? DEFAULT_FORMATION,
        style: record.style ?? 'balanced',
        instructions: record.instructions ?? [],
        lineup: [],
        substitutes: [],
      }
    }
    if (record && Array.isArray(record.lineup) && record.lineup.length === 11) {
      const lineupPlayerIds = record.lineup.map((e) => e.playerId).filter(Boolean)
      if (new Set(lineupPlayerIds).size === 11 && lineupPlayerIds.every((id) => playerMap.has(id))) {
        return {
          formation: record.formation ?? DEFAULT_FORMATION,
          style: record.style ?? 'balanced',
          instructions: record.instructions ?? [],
          lineup: record.lineup.map((entry, index) => ({
            player: playerMap.get(entry.playerId)!,
            playerId: entry.playerId,
            position: entry.position,
            slot: entry.slot ?? index,
          })),
          substitutes: record.substitutePlayerIds
            .map((id) => playerMap.get(id))
            .filter((p): p is Player => !!p),
          players,
        }
      }
    }
  } catch {
    // Fallback to the setup of older saves
  }

  // 2. Fallback to the setup of older saves
  try {
    if (!olderSetup) return withoutLineup

    const parsed: unknown = JSON.parse(olderSetup)
    if (!parsed || typeof parsed !== 'object') return withoutLineup
    const setup = parsed as Partial<TacticalSetup>
    const lineup = setup.lineup
    if (!Array.isArray(lineup) || lineup.length !== 11) return withoutLineup

    const lineupPlayerIds: string[] = []
    for (const entry of lineup) {
      const pId = entry?.player?.id ?? (entry as { playerId?: string })?.playerId
      if (!pId || !playerMap.has(pId)) return withoutLineup
      lineupPlayerIds.push(pId)
    }

    // Comparing player IDs rather than object references prevents duplicated entries
    if (new Set(lineupPlayerIds).size !== 11) return withoutLineup

    return {
      formation: setup.formation ?? DEFAULT_FORMATION,
      style: setup.style ?? 'balanced',
      instructions: Array.isArray(setup.instructions) ? setup.instructions : [],
      lineup: lineup.map((entry, index) => {
        const pId = entry.player?.id ?? (entry as { playerId?: string }).playerId!
        return {
          player: playerMap.get(pId)!,
          playerId: pId,
          position: entry.position,
          slot: entry.slot ?? index,
        }
      }),
      substitutes: (setup.substitutes ?? [])
        .map((s) => (typeof s === 'string' ? playerMap.get(s) : playerMap.get(s.id)))
        .filter((p): p is Player => !!p)
        .slice(0, 7),
      players,
    }
  } catch {
    return withoutLineup
  }
}
