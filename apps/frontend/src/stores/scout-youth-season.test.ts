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

  async function reachNewSeason() {
    for (let week = 0; week < 8; week++) {
      await useCalendarStore().advanceWeek()
      if (useSaveStore().currentSave!.seasons.length > 0) return
    }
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

    // An emptied academy waits for the next season instead of revealing the same players again
    for (const youth of [...youthStore.youthPlayers]) await youthStore.releaseYouthPlayer(youth.id)
    await youthStore.loadYouth()
    expect(youthStore.youthPlayers).toEqual([])
  })

  it('retires a veteran at the end of the season and closes his negotiations', async () => {
    const { db, p1 } = await setupWorld()
    const squad = Array.from({ length: 20 }, (_, index) => ({
      ...p1,
      id: `mate_${index}`,
      contractUntil: '2027-12-31',
    }))
    const veteran = { ...p1, id: 'veteran', name: 'Old Veteran', age: 45 }
    await db.table('players').bulkPut([...squad, veteran])
    await db.table('youth_players').bulkPut([
      { ...p1, id: 'youth_a', age: 16 },
      { ...p1, id: 'youth_b', name: 'Late Youth', age: 19 },
    ])
    const offer = { fromClubId: 'c2', toClubId: 'c1', type: 'permanent', fee: 1, salary: 1 }
    await db.table('transfer_offers').bulkPut([
      { ...offer, id: 'o1', playerId: 'veteran', status: 'pending', date: '2025-11-01' },
      { ...offer, id: 'o2', playerId: 'mate_1', status: 'pending', date: '2025-11-01' },
    ])

    // With the window open, the other negotiation goes on
    await db.table('competitions').toCollection().modify((competition) => {
      competition.rules.transferWindows = [{ start: '01-01', end: '12-31' }]
    })

    await useCalendarStore().loadMatches()
    await reachNewSeason()

    expect(await db.table('players').get('veteran')).toMatchObject({ clubId: null, retired: true })
    expect((await db.table('transfer_offers').get('o1')).status).toBe('rejected')
    expect((await db.table('transfer_offers').get('o2')).status).toBe('pending')
    expect((await db.table('youth_players').get('youth_a')).age).toBe(17)
    expect(await db.table('youth_players').get('youth_b')).toBeUndefined()
    const news = JSON.stringify(await db.table('inbox_messages').toArray())
    expect(news).toContain('Old Veteran')
    expect(news).toContain('Late Youth')
    expect(await db.table('players').where('clubId').equals('c2').count()).toBeGreaterThan(1)
  })

  it('closes a finished season, saves snapshot, ages players, and generates next season', async () => {
    const { db } = await setupWorld()
    const calendarStore = useCalendarStore()
    const saveStore = useSaveStore()

    await calendarStore.loadMatches()
    // The weeks after the last match are played too, until the day of the new season
    expect(await calendarStore.advanceWeek()).toBeNull()
    expect(saveStore.currentSave?.currentDate).toBe('2025-12-08T00:00:00.000Z')
    expect(saveStore.currentSave?.seasons).toHaveLength(0)

    await reachNewSeason()
    const [snapshot] = saveStore.currentSave!.seasons
    expect(saveStore.currentSave?.currentDate).toBe('2026-01-05T00:00:00.000Z')
    expect(snapshot?.year).toBe(2025)
    expect(snapshot?.summary.championId).toBe('c1')
    expect(saveStore.currentSave?.seasons).toHaveLength(1)
    expect(calendarStore.upcomingMatches.length).toBe(2)

    const agedP1 = await db.table('players').get('p1')
    expect(agedP1?.age).toBe(23)
  })
})
