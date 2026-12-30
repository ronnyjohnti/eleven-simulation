import type { Player, PlayerHistoryEntry, TransferRecord } from '@eleven/shared-types'
import { useActiveDb } from '@/composables/useActiveDb'

function getDb() {
  const { activeDb } = useActiveDb()
  return activeDb.value
}

function table() {
  const db = getDb()
  if (!db) return null
  return (db as unknown as { players: import('dexie').Table<Player, string> }).players
}

const playersRepo = {
  async getAll(): Promise<Player[]> {
    const t = table()
    if (!t) return []
    return t.toArray()
  },

  /** Number of players of each club, without reading them. */
  async getSquadSizes(): Promise<Map<string, number>> {
    const sizes = new Map<string, number>()
    const keys = (await table()?.orderBy('clubId').keys()) ?? []
    for (const id of keys as string[]) sizes.set(id, (sizes.get(id) ?? 0) + 1)
    return sizes
  },

  async getById(id: string): Promise<Player | undefined> {
    const t = table()
    if (!t) return undefined
    return t.get(id)
  },

  async getByIds(ids: string[]): Promise<Player[]> {
    const t = table()
    if (!t) return []
    return (await t.bulkGet(ids)).filter((player) => player !== undefined)
  },

  /** Every season of the player, with the ones that the archive keeps. */
  async getWholeHistory(player: Player): Promise<PlayerHistoryEntry[]> {
    const archive = await useActiveDb().activeDb.value?.player_archives.get(player.id)
    return [...(archive?.history ?? []), ...(player.history ?? [])]
  },

  /** Every change of club that the career recorded. */
  async getTransfers(playerId: string): Promise<TransferRecord[]> {
    const db = useActiveDb().activeDb.value
    return db ? db.transfers.filter((record) => record.playerId === playerId).toArray() : []
  },

  async getByClubId(clubId: string): Promise<Player[]> {
    const t = table()
    if (!t) return []
    return t.where('clubId').equals(clubId).toArray()
  },

  /** The squad and the players lent to other clubs, whose wages the club may still share. */
  async getPayroll(clubId: string): Promise<Player[]> {
    const t = table()
    if (!t) return []
    return t.where('clubId').equals(clubId).or('loan.loanedFromClubId').equals(clubId).toArray()
  },

  async bulkPut(players: Player[]): Promise<void> {
    const t = table()
    if (!t) return
    await t.bulkPut(players)
  },

  async bulkAdd(players: Player[]): Promise<void> {
    const t = table()
    if (!t) return
    await t.bulkAdd(players)
  },

  async put(player: Player): Promise<void> {
    const t = table()
    if (!t) return
    await t.put(player)
  },

  /** An explicit `undefined` removes the field from the stored player. */
  async update(
    id: string,
    changes: { [K in keyof Player]?: Player[K] | undefined },
  ): Promise<number> {
    const t = table()
    if (!t) return 0
    return t.update(id, changes as Partial<Player>)
  },
}

export default playersRepo
