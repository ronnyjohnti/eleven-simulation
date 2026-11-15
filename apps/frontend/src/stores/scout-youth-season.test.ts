import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import type { Club, Competition, Match, Player, Save } from '@eleven/shared-types'
import { useActiveDb } from '@/composables/useActiveDb'
import { useCalendarStore } from './useCalendarStore'
import { useSaveStore } from './useSaveStore'
import { useScoutStore } from './useScoutStore'
import { useYouthStore } from './useYouthStore'
import savesRepo from '@/db/applicationRepos/savesRepo'

vi.hoisted(() => {
  const values = new Map<string, string>()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
      removeItem: (key: string) => values.delete(key),
    },
  })
})

function makeClub(id: string): Club {
  return {
    id,
    name: `Club ${id}`,
    shortName: id.toUpperCase(),
    countryCode: 'BRA',
    gender: 'male',
    reputation: 75,
    finances: {
      balance: 1_000_000,
      weeklyWage: 20_000,
      transferBudget: 500_000,
      revenues: [],
      expenses: [],
      sponsors: [],
      debts: [],
    },
    stadium: { name: `${id} Arena`, capacity: 35_000 },
    tactics: {
      formation: '4-3-3',
      style: 'balanced',
      instructions: [],
      lineup: [],
      substitutes: [],
    },
    aiProfile: {
      type: 'neutral',
      spendingAggression: 0.5,
      youthFocus: 0.5,
      tacticalPreference: 'balanced',
    },
    staffIds: [],
    playerIds: [],
    youthAcademy: { level: 7 },
  }
}

function makePlayer(id: string, clubId: string): Player {
  return {
    id,
    name: `Player ${id}`,
    age: 22,
    gender: 'male',
    nationality: 'BRA',
    dominantFoot: 'right',
    clubId,
    positions: [{ code: 'ST', familiarity: 95 }],
    attributes: {
      finishing: 78,
      passing: 72,
      defending: 40,
      speed: 82,
      physical: 76,
      technique: 76,
      reflexes: 20,
    },
    hidden: {
      potential: 85,
      consistency: 75,
      bigGamePerformance: 70,
    },
    morale: 80,
    fitness: 95,
    contractUntil: '2025-12-31T00:00:00.000Z',
    salary: 15_000,
    value: 1_200_000,
    history: [],
  }
}

describe('scout, youth, and season rollover flows', () => {
  let saveId: string

  beforeEach(() => {
    setActivePinia(createPinia())
    saveId = `sys-test-${Date.now()}-${Math.floor(Math.random() * 1_000_000)}`
  })

  afterEach(async () => {
    const { activeDb, setActiveSaveId } = useActiveDb()
    activeDb.value?.close()
    setActiveSaveId(null)
    await Dexie.delete(`ElevenSimulation__${saveId}`)
    await savesRepo.delete(saveId)
  })

  async function setupWorld() {
    const save: Save = {
      id: saveId,
      name: 'Career Flow Test',
      version: '0.1.0',
      createdAt: '2025-01-01T00:00:00.000Z',
      updatedAt: '2025-01-01T00:00:00.000Z',
      currentDate: '2025-12-01T00:00:00.000Z',
      playerClubId: 'c1',
      careerMode: 'manager',
      gender: 'male',
      seasons: [],
    }
    await savesRepo.create(save)
    const { activeDb, setActiveSaveId } = useActiveDb()
    setActiveSaveId(saveId)
    const db = activeDb.value!

    const c1 = makeClub('c1')
    const c2 = makeClub('c2')
    const p1 = makePlayer('p1', 'c1')
    const p2 = makePlayer('p2', 'c2')
    c1.playerIds = ['p1']
    c2.playerIds = ['p2']

    const competition: Competition = {
      id: 'br-serie-a',
      name: 'Série A',
      seasonId: '2025',
      type: 'league',
      gender: 'male',
      clubIds: ['c1', 'c2'],
      rounds: [{ number: 1, matchIds: ['m1'] }],
      standings: [
        { clubId: 'c1', played: 1, won: 1, drawn: 0, lost: 0, goalsFor: 2, goalsAgainst: 0, points: 3 },
        { clubId: 'c2', played: 1, won: 0, drawn: 0, lost: 1, goalsFor: 0, goalsAgainst: 2, points: 0 },
      ],
      rules: {
        teamCount: 2,
        foreignPlayerLimit: null,
        transferWindows: [],
        promotionSpots: 0,
        relegationSpots: 1,
        pointsForWin: 3,
      },
    }
    const match: Match = {
      id: 'm1',
      competitionId: 'br-serie-a',
      round: 1,
      homeClubId: 'c1',
      awayClubId: 'c2',
      date: '2025-11-30T00:00:00.000Z',
      status: 'simulated',
      result: { homeGoals: 2, awayGoals: 0 },
      events: [{ minute: 15, type: 'goal', clubId: 'c1', playerId: 'p1', description: 'goal' }],
      tactics: {
        home: { formation: '4-3-3', style: 'balanced', instructions: [], lineup: [], substitutes: [] },
        away: { formation: '4-3-3', style: 'balanced', instructions: [], lineup: [], substitutes: [] },
      },
      stats: {
        homePossession: 50,
        awayPossession: 50,
        homeShots: 0,
        awayShots: 0,
        homeShotsOnTarget: 0,
        awayShotsOnTarget: 0,
        homeFouls: 0,
        awayFouls: 0,
        homeYellowCards: 0,
        awayYellowCards: 0,
        homeRedCards: 0,
        awayRedCards: 0,
        homexG: 0,
        awayxG: 0,
      },
      seed: 1,
    }

    await db.table('clubs').bulkPut([c1, c2])
    await db.table('players').bulkPut([p1, p2])
    await db.table('competitions').put(competition)
    await db.table('matches').put(match)

    const saveStore = useSaveStore()
    saveStore.currentSave = save
    saveStore.playerClub = c1
    return { db, p1, p2 }
  }

  it('persists scout reports and youth promotions in Dexie', async () => {
    const { db, p2 } = await setupWorld()
    const scoutStore = useScoutStore()
    const youthStore = useYouthStore()

    await scoutStore.requestReport(p2)
    expect(scoutStore.reports).toHaveLength(1)
    await scoutStore.loadReports()
    expect(scoutStore.reports[0]?.playerId).toBe(p2.id)

    await youthStore.loadYouth()
    expect(youthStore.academyLevel).toBe(7)
    expect(youthStore.youthPlayers.length).toBeGreaterThanOrEqual(3)

    const targetYouth = youthStore.youthPlayers[0]!
    await youthStore.promotePlayer(targetYouth.id)
    expect(await db.table('players').get(targetYouth.id)).toBeDefined()
    expect(await db.table('youth_players').get(targetYouth.id)).toBeUndefined()
    const club = await db.table('clubs').get('c1')
    expect(club?.playerIds).toContain(targetYouth.id)
  })

  it('closes a finished season, saves snapshot, ages players, and generates next season', async () => {
    const { db } = await setupWorld()
    const calendarStore = useCalendarStore()
    const saveStore = useSaveStore()

    await calendarStore.loadMatches()
    expect(calendarStore.isSeasonFinished).toBe(true)

    const snapshot = await calendarStore.advanceToNextSeason()
    expect(snapshot?.year).toBe(2025)
    expect(snapshot?.summary.championId).toBe('c1')
    expect(saveStore.currentSave?.seasons).toHaveLength(1)
    expect(calendarStore.isSeasonFinished).toBe(false)
    expect(calendarStore.upcomingMatches.length).toBe(2)

    const agedP1 = await db.table('players').get('p1')
    expect(agedP1?.age).toBe(23)
  })
})
