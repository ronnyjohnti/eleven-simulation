import { defineStore } from 'pinia'
import { ref } from 'vue'
import type Dexie from 'dexie'
import type { Table } from 'dexie'
import type { Player, StaffMember } from '@eleven/shared-types'
import {
  generateScoutReport,
  hashSeed,
  localized,
  type ScoutReport,
} from '@eleven/simulation-engine'
import { useActiveDb } from '@/composables/useActiveDb'
import { useSaveStore } from './useSaveStore'
import inboxRepo from '@/db/repositories/inboxRepo'

export interface PersistedScoutReport extends ScoutReport {
  id: string
  clubId: string
  createdAt: string
}

type ScoutDatabase = Dexie & {
  players: Table<Player, string>
  staff: Table<StaffMember, string>
  scout_reports: Table<PersistedScoutReport, string>
}

function getDb(): ScoutDatabase {
  const { activeDb } = useActiveDb()
  if (!activeDb.value) throw new Error('No active career database')
  return activeDb.value as unknown as ScoutDatabase
}

export const useScoutStore = defineStore('scout', () => {
  const reports = ref<PersistedScoutReport[]>([])
  const isLoading = ref(false)

  async function loadReports(clubId?: string): Promise<void> {
    isLoading.value = true
    try {
      const saveStore = useSaveStore()
      const targetClubId = clubId ?? saveStore.currentSave?.playerClubId
      if (!targetClubId) {
        reports.value = []
        return
      }
      const db = getDb()
      const [stored, allPlayers] = await Promise.all([
        db.scout_reports.where('clubId').equals(targetClubId).toArray(),
        db.players.toArray(),
      ])
      const playerMap = new Map(allPlayers.map((p) => [p.id, p]))
      reports.value = stored
        .map((report) => {
          const resolvedPlayer = playerMap.get(report.playerId) ?? report.player
          return {
            ...report,
            ...(resolvedPlayer ? { player: resolvedPlayer } : {}),
          }
        })
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    } finally {
      isLoading.value = false
    }
  }

  async function requestReport(player: Player, clubId?: string): Promise<PersistedScoutReport> {
    const saveStore = useSaveStore()
    const targetClubId = clubId ?? saveStore.currentSave?.playerClubId
    if (!targetClubId) throw new Error('No active club selected')
    const db = getDb()
    const currentDate = saveStore.currentSave?.currentDate ?? new Date().toISOString()

    const clubStaff = await db.staff.where('clubId').equals(targetClubId).toArray()
    const bestScout = clubStaff
      .filter((member) => member.role === 'scout')
      .sort((a, b) => b.attributes.judgingPlayerAbility - a.attributes.judgingPlayerAbility)[0]
    const scoutSkill = bestScout ? bestScout.attributes.judgingPlayerAbility : 60

    const seed = hashSeed(`${targetClubId}:${player.id}:${currentDate}`)
    const generated = generateScoutReport(player, scoutSkill, seed)
    const persisted: PersistedScoutReport = {
      ...generated,
      id: `scout_${targetClubId}_${player.id}`,
      clubId: targetClubId,
      createdAt: currentDate,
      player,
    }

    await db.scout_reports.put(persisted)
    await inboxRepo.add({
      id: `inbox_${persisted.id}`,
      clubId: targetClubId,
      date: currentDate,
      category: 'scout',
      text: {
        title: localized('news.scoutReport.title', { player: player.displayName ?? player.name }),
        subtitle: localized('news.scoutReport.subtitle', {
          min: generated.overallEstimate[0],
          max: generated.overallEstimate[1],
          age: player.age,
        }),
      },
      read: false,
      actionRoute: '/game/scout',
    })
    reports.value = [persisted, ...reports.value.filter((r) => r.id !== persisted.id)]
    return persisted
  }

  async function removeReport(reportId: string): Promise<void> {
    const db = getDb()
    await db.scout_reports.delete(reportId)
    reports.value = reports.value.filter((r) => r.id !== reportId)
  }

  return { reports, isLoading, loadReports, requestReport, removeReport }
})
