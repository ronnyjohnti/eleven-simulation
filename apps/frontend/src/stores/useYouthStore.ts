import { defineStore } from 'pinia'
import { ref } from 'vue'
import type Dexie from 'dexie'
import type { Table } from 'dexie'
import type { Club, Player } from '@eleven/shared-types'
import { generateYouthIntake, hashSeed, localized } from '@eleven/simulation-engine'
import { useActiveDb } from '@/composables/useActiveDb'
import { useSaveStore } from './useSaveStore'
import inboxRepo from '@/db/repositories/inboxRepo'

type YouthDatabase = Dexie & {
  clubs: Table<Club, string>
  players: Table<Player, string>
  youth_players: Table<Player, string>
}

function getDb(): YouthDatabase {
  const { activeDb } = useActiveDb()
  if (!activeDb.value) throw new Error('No active career database')
  return activeDb.value as YouthDatabase
}

export const useYouthStore = defineStore('youth', () => {
  const youthPlayers = ref<Player[]>([])
  const academyLevel = ref(1)
  const isLoading = ref(false)

  async function loadYouth(clubId?: string): Promise<void> {
    isLoading.value = true
    try {
      const saveStore = useSaveStore()
      const save = saveStore.currentSave
      const targetClubId = clubId ?? save?.playerClubId
      if (!targetClubId) {
        youthPlayers.value = []
        return
      }
      const db = getDb()
      const [club, existing] = await Promise.all([
        db.clubs.get(targetClubId),
        db.youth_players.where('clubId').equals(targetClubId).toArray(),
      ])
      academyLevel.value = club?.youthAcademy.level ?? 1

      if (existing.length === 0 && club && !club.youthAcademy.opened) {
        const seed = hashSeed(`${save?.id ?? 'save'}:${targetClubId}:youth:initial`)
        const intake = generateYouthIntake(
          targetClubId,
          academyLevel.value,
          seed,
          club.countryCode,
        )
        // In older careers some of them may have been promoted already
        const promoted = await db.players.bulkGet(intake.map((player) => player.id))
        const initialIntake = intake.filter((_, index) => !promoted[index])
        await db.transaction('rw', [db.youth_players, db.clubs], async () => {
          await db.youth_players.bulkPut(initialIntake)
          await db.clubs.update(targetClubId, { 'youthAcademy.opened': true })
        })
        youthPlayers.value = initialIntake
      } else {
        youthPlayers.value = existing
      }
    } finally {
      isLoading.value = false
    }
  }

  async function generateNewIntake(clubId?: string, tag?: string): Promise<Player[]> {
    const saveStore = useSaveStore()
    const save = saveStore.currentSave
    const targetClubId = clubId ?? save?.playerClubId
    if (!targetClubId) throw new Error('No active club selected')
    const db = getDb()
    const [club, existing] = await Promise.all([
      db.clubs.get(targetClubId),
      db.youth_players.where('clubId').equals(targetClubId).toArray(),
    ])
    const level = club?.youthAcademy.level ?? 1
    const maxCapacity = 12
    const slotsAvailable = Math.max(0, maxCapacity - existing.length)
    if (slotsAvailable === 0) return []

    const seed = hashSeed(
      `${save?.id ?? 'save'}:${targetClubId}:youth:${tag ?? save?.currentDate ?? Date.now()}`,
    )
    const intake = generateYouthIntake(targetClubId, level, seed, club?.countryCode).slice(
      0,
      slotsAvailable,
    )
    if (intake.length > 0) {
      await db.youth_players.bulkPut(intake)
      youthPlayers.value = [...youthPlayers.value, ...intake]
    }
    return intake
  }

  async function promotePlayer(playerId: string): Promise<Player> {
    const db = getDb()
    const promoted = await db.transaction(
      'rw',
      [db.youth_players, db.players, db.clubs],
      async () => {
        const youth = await db.youth_players.get(playerId)
        if (!youth || !youth.clubId) {
          throw new Error('Youth player was not found')
        }
        const club = await db.clubs.get(youth.clubId)
        if (!club) {
          throw new Error('Club was not found')
        }
        const promotedPlayer: Player = {
          ...youth,
          clubId: club.id,
        }
        const updatedClub: Club = {
          ...club,
          playerIds: [...new Set([...club.playerIds, promotedPlayer.id])],
        }
        await Promise.all([
          db.players.put(promotedPlayer),
          db.clubs.put(updatedClub),
          db.youth_players.delete(playerId),
        ])
        return promotedPlayer
      },
    )

    const saveStore = useSaveStore()
    await inboxRepo.add({
      id: `inbox_youth_${promoted.id}`,
      clubId: promoted.clubId ?? '',
      date: saveStore.currentSave?.currentDate ?? new Date().toISOString(),
      category: 'youth',
      text: {
        title: localized('news.youth.title', { player: promoted.displayName ?? promoted.name }),
        subtitle: localized('news.youth.subtitle', {
          position: promoted.positions[0]?.code ?? 'CM',
          age: promoted.age,
        }),
      },
      read: false,
      actionRoute: '/game/squad',
    })
    youthPlayers.value = youthPlayers.value.filter((player) => player.id !== playerId)
    return promoted
  }

  async function releaseYouthPlayer(playerId: string): Promise<void> {
    const db = getDb()
    await db.youth_players.delete(playerId)
    youthPlayers.value = youthPlayers.value.filter((player) => player.id !== playerId)
  }

  return {
    youthPlayers,
    academyLevel,
    isLoading,
    loadYouth,
    generateNewIntake,
    promotePlayer,
    releaseYouthPlayer,
  }
})
