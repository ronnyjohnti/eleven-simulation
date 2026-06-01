/* eslint-disable @typescript-eslint/no-explicit-any */
import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { useSaveStore } from './useSaveStore'
import { simulateMatch, calculateStandings } from '@eleven/simulation-engine'
import type { Match, Player, MatchTactics, PositionCode } from '@eleven/shared-types'
import { useActiveDb } from '@/composables/useActiveDb'
import matchesRepo from "@/db/repositories/matchesRepo";
import savesRepo from "@/db/applicationRepos/savesRepo";
import clubsRepo from "@/db/repositories/clubsRepo";
import playersRepo from "@/db/repositories/playersRepo";
import competitionsRepo from "@/db/repositories/competitionsRepo";

export const useCalendarStore = defineStore('calendar', () => {
  const saveStore = useSaveStore()
  const { activeDb } = useActiveDb()

  const currentDate = computed(() => saveStore.currentSave?.currentDate || new Date().toISOString())
  const upcomingMatches = ref<Match[]>([])
  const completedMatches = ref<Match[]>([])

  async function loadMatches() {
    if (!activeDb.value) return
    const upcoming = await matchesRepo.getUpcoming()
    const completed = await matchesRepo.getCompleted()

    // Sort upcoming by date ascending
    upcomingMatches.value = upcoming.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
    // Sort completed by date descending
    completedMatches.value = completed.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
  }

  async function advanceWeek() {
    if (!saveStore.currentSave) return
    if (!activeDb.value) return

    const current = new Date(currentDate.value)
    const nextWeek = new Date(current)
    nextWeek.setDate(nextWeek.getDate() + 7)

    const matchesToSimulate = upcomingMatches.value.filter(
      (m) => new Date(m.date) <= nextWeek
    )

    if (matchesToSimulate.length === 0) {
      saveStore.currentSave.currentDate = nextWeek.toISOString()
      saveStore.currentSave.updatedAt = new Date().toISOString()
      await savesRepo.update(saveStore.currentSave.id, {
        currentDate: saveStore.currentSave.currentDate,
        updatedAt: saveStore.currentSave.updatedAt
      })
      return
    }

    // 1. Prepare data and run simulations in parallel (Web Workers)
    const simulationTasks = []
    
    for (const match of matchesToSimulate) {
      const homeClub = await clubsRepo.getById(match.homeClubId)
      const awayClub = await clubsRepo.getById(match.awayClubId)

      if (!homeClub || !awayClub) continue

      const homePlayers = await playersRepo.getByClubId(match.homeClubId)
      const awayPlayers = await playersRepo.getByClubId(match.awayClubId)

      const buildTactics = (club: any, players: Player[]): MatchTactics => {
        return {
          ...club.tactics,
          lineup: players.slice(0, 11).map(p => ({
            playerId: p.id,
            position: (p.positions[0]?.code || 'CM') as PositionCode
          })),
          substitutes: players.slice(11, 18).map(p => ({
            playerId: p.id,
            position: (p.positions[0]?.code || 'CM') as PositionCode
          })),
          captainId: players[0]?.id || ''
        } as unknown as MatchTactics
      }

      const homeInput = {
        clubId: homeClub.id,
        tactics: buildTactics(homeClub, homePlayers),
        players: homePlayers
      }

      const awayInput = {
        clubId: awayClub.id,
        tactics: buildTactics(awayClub, awayPlayers),
        players: awayPlayers
      }

      const seed = match.seed || Math.floor(Math.random() * 1000000)
      
      simulationTasks.push(
        simulationService.runSimulation(homeInput as any, awayInput as any, seed, match.id)
          .then(result => ({ match, result }))
      )
    }

    const simulationResults = await Promise.all(simulationTasks)

    // 2. Persist results in a single transaction
    await (activeDb.value as any).transaction('rw', [(activeDb.value as any).matches, (activeDb.value as any).competitions, (activeDb.value as any).saves], async () => {
      for (const { match, result } of simulationResults) {
        match.status = 'simulated'
        match.result = result.result
        match.events = result.events
        match.stats = result.stats
        match.tactics = result.tactics

        await matchesRepo.update(match.id, match)
      }

      // Update competition standings
      const compIds = new Set(matchesToSimulate.map(m => m.competitionId))

      for (const compId of compIds) {
        const comp = await competitionsRepo.getById(compId)
        if (comp) {
          const allMatches = await (activeDb.value as any).matches.where('competitionId').equals(compId).toArray()
          const standings = calculateStandings(allMatches, comp.clubIds, comp.rules.pointsForWin)
          comp.standings = standings
          await competitionsRepo.update(compId, { standings })
        }
      }

      // Trigger Auto-save
      saveStore.currentSave!.currentDate = nextWeek.toISOString()
      saveStore.currentSave!.updatedAt = new Date().toISOString()

      await savesRepo.update(saveStore.currentSave!.id, {
        currentDate: saveStore.currentSave!.currentDate,
        updatedAt: saveStore.currentSave!.updatedAt
      })
    })

    // Refresh store state after simulation
    await loadMatches()
  }

  return {
    currentDate,
    upcomingMatches,
    completedMatches,
    loadMatches,
    advanceWeek,
  }
})
