import type { Player, PlayerHistoryEntry } from '@eleven/shared-types'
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

  async getByClubId(clubId: string): Promise<Player[]> {
    const t = table()
    if (!t) return []
    return t.where('clubId').equals(clubId).toArray()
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
