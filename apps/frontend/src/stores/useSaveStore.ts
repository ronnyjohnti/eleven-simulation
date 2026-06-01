/* eslint-disable @typescript-eslint/no-explicit-any */
import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { Save, Competition, Match, Club } from '@eleven/shared-types'
import { BRAZIL_SERIE_A_CLUBS, BRAZIL_SERIE_A_PLAYERS } from '@eleven/database-schema'
import { generateLeagueCalendar } from '@eleven/simulation-engine'
import { useActiveDb } from '@/composables/useActiveDb'
import savesRepo from "@/db/applicationRepos/savesRepo";

type CreateSaveOptions = {
  databaseId: string
  leagueId: string
  clubId: string
  startDate: string
}

export const useSaveStore = defineStore('save', () => {
  const currentSave = ref<Save | null>(null)
  const playerClub = ref<Club | null>(null)
  const saves = ref<Save[]>([])
  const { activeDb, activeSaveId, setActiveSaveId } = useActiveDb()

  async function createSave(save: Save, opts?: CreateSaveOptions) {
    await savesRepo.create(save)
    currentSave.value = save
    setActiveSaveId(save.id)

    // Switch active DB context to this save and seed isolated world data
    const adb = activeDb.value;

    if (!adb) {
      return
    }

    // Determine seeding by selected database/league; default to BR Série A if missing
    const databaseId = opts?.databaseId ?? 'eleven-vanilla'
    const leagueId = opts?.leagueId ?? 'br-serie-a'

    // Clubs
    const baseClubs = ((): typeof BRAZIL_SERIE_A_CLUBS => {
      if (databaseId === 'eleven-vanilla' && leagueId === 'br-serie-a') {
        return BRAZIL_SERIE_A_CLUBS
      }

      return BRAZIL_SERIE_A_CLUBS // fallback
    })()
    const clubsWithComp = baseClubs.map(c => ({
      ...c,
      competitionId: leagueId,
    }))
    await (adb as any).clubs.bulkPut(clubsWithComp)

    // Players — for agora usamos o gerador estático existente
    await (adb as any).players.bulkPut(BRAZIL_SERIE_A_PLAYERS)

    // Set current player club
    playerClub.value = clubsWithComp.find(c => c.id === save.playerClubId) as Club ?? null

    // Competition
    const clubIds = clubsWithComp.map(c => c.id)
    const calendar = generateLeagueCalendar(clubIds, new Date(opts?.startDate ?? save.currentDate))

    const competition: Competition = {
      id: leagueId,
      name: leagueId === 'br-serie-a' ? 'Série A (Brasil)' : leagueId,
      type: 'league',
      gender: 'male',
      seasonId: '2025',
      clubIds,
      rounds: calendar.map(r => ({ number: r.number, matchIds: r.matchIds })),
      rules: {
        teamCount: clubIds.length,
        foreignPlayerLimit: 7,
        transferWindows: [],
        promotionSpots: 0,
        relegationSpots: 4,
        pointsForWin: 3
      },
      standings: clubIds.map(clubId => ({
        clubId,
        played: 0,
        won: 0,
        drawn: 0,
        lost: 0,
        goalsFor: 0,
        goalsAgainst: 0,
        points: 0
      }))
    }
    await (adb as any).competitions.put(competition)

    // Matches
    const matches: Match[] = []
    calendar.forEach(round => {
      round.matches.forEach((m, idx) => {
        matches.push({
          id: round.matchIds[idx],
          competitionId: competition.id,
          homeClubId: m.homeClubId,
          awayClubId: m.awayClubId,
          date: m.date,
          status: 'scheduled',
          seed: Math.floor(Math.random() * 1000000)
        } as Match)
      })
    })
    await (adb as any).matches.bulkPut(matches)

    await listSaves()
  }

  async function loadSave(id: string) {
    const save = await savesRepo.getById(id)
    console.log('Loaded save:', save)

    if (save) {
      currentSave.value = save
      setActiveSaveId(save.id)
      
      const adb = activeDb.value
      if (adb) {
        playerClub.value = await (adb as any).clubs.get(save.playerClubId) ?? null
      }
    }
  }

  async function listSaves() {
    saves.value = await savesRepo.getAll()
  }

  async function deleteSave(id: string) {
    await savesRepo.delete(id)

    if (currentSave.value?.id === id) {
      currentSave.value = null
      playerClub.value = null
    }

    await listSaves()
  }

  async function exportSave(id: string): Promise<string> {
    // Stub logic for export
    const save = await savesRepo.getById(id)
    if (!save) {
      throw new Error(`Save with id ${id} not found`)
    }
    return JSON.stringify(save)
  }

  async function importSave(json: string) {
    // Stub logic for import
    try {
      const parsedSave: Save = JSON.parse(json)
      await savesRepo.create(parsedSave)
      await listSaves()
    } catch (err) {
      console.error('Failed to import save:', err)
      throw new Error('Invalid save data', { cause: err })
    }
  }

  async function hydrate() {
    if (activeSaveId.value) {
      const save = await savesRepo.getById(activeSaveId.value)
      if (save) {
        currentSave.value = save
        
        const adb = activeDb.value
        if (adb) {
          playerClub.value = await (adb as any).clubs.get(save.playerClubId) ?? null
        }
      }
    }
    await listSaves()
  }

  return {
    currentSave,
    playerClub,
    saves,
    createSave,
    loadSave,
    listSaves,
    deleteSave,
    exportSave,
    importSave,
    hydrate,
  }
})
