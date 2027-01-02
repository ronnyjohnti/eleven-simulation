import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Save } from '@eleven/shared-types'
import { FRIENDLY_COMPETITION_ID, createFriendly, freeWeeks } from '@eleven/simulation-engine'
import { useActiveDb } from '@/composables/useActiveDb'
import savesRepo from '@/db/applicationRepos/savesRepo'
import { needsBackup, nextBackupReminder } from '@/utils/backup'
import { useCalendarStore } from './useCalendarStore'
import { useGuideStore } from './useGuideStore'
import { useSaveStore } from './useSaveStore'
import { useTransferStore } from './useTransferStore'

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

describe('comforts of the career', () => {
  let saveId: string

  beforeEach(() => {
    setActivePinia(createPinia())
    localStorage.removeItem('eleven:guide')
    saveId = `comfort-${crypto.randomUUID()}`
  })

  function newSave(): Save {
    return {
      id: saveId,
      name: 'Comfort',
      version: '1.0',
      createdAt: '2025-01-01T00:00:00.000Z',
      updatedAt: '2025-01-01T00:00:00.000Z',
      currentDate: '2025-01-01T00:00:00.000Z',
      playerClubId: 'flamengo',
      careerMode: 'manager',
      gender: 'male',
      seasons: [],
    }
  }

  /** A career with nothing to play for a while. */
  async function createCareer(until: string) {
    const save = newSave()
    await useSaveStore().createSave(save, {
      databaseId: 'eleven-vanilla',
      leagueId: 'br-serie-a',
      clubId: save.playerClubId,
      startDate: save.currentDate,
    })
    const calendar = useCalendarStore()
    await useActiveDb()
      .activeDb.value!.matches.filter(({ date }) => date < until)
      .delete()
    await calendar.loadMatches()
    return calendar
  }

  afterEach(async () => {
    const { activeDb, setActiveSaveId } = useActiveDb()
    activeDb.value?.close()
    setActiveSaveId(null)
    await Dexie.delete(`ElevenSimulation__${saveId}`)
    await savesRepo.delete(saveId)
  })

  it('passes the weeks without matches until the next one, or until told to stop', async () => {
    const calendar = await createCareer('2025-01-20')
    expect(calendar.isMatchFarAway).toBe(true)
    const advancing = calendar.advanceToNextMatch()
    await vi.waitUntil(() => calendar.isAdvancing)
    calendar.stopAdvancing()
    expect(await advancing).toBeNull()
    expect(calendar.currentDate.slice(0, 10)).toBe('2025-01-08')

    let id: string | null = null
    for (let stops = 0; !id && stops < 5; stops++) {
      id = await calendar.advanceToNextMatch()
      // A good offer, or one in its last day, may stop it on the way, and then he goes on
      for (const offerId of calendar.offersToAnswer) await useTransferStore().rejectOffer(offerId)
    }
    const live = await useActiveDb().activeDb.value!.matches.get(id!)
    expect(live).toMatchObject({ status: 'live' })
    expect(live!.date >= '2025-01-20').toBe(true)
    expect(calendar.isSkipping).toBe(false)
  })

  it('does not let the last day of an offer pass before the answer', async () => {
    const calendar = await createCareer('2025-03-01')
    const db = useActiveDb().activeDb.value!
    const [player] = await db.players.where('clubId').equals('flamengo').toArray()
    await db.transfer_offers.put({
      id: 'last_day',
      playerId: player!.id,
      fromClubId: 'palmeiras',
      toClubId: 'flamengo',
      type: 'permanent',
      fee: 1_000_000,
      salary: 10_000,
      contractYears: 3,
      status: 'pending',
      date: '2025-01-01',
      responseDeadline: '2025-01-08',
    })
    // The offer arrives with a week to answer, which passes
    await calendar.advanceWeek()
    expect(calendar.currentDate.slice(0, 10)).toBe('2025-01-08')
    for (let attempt = 0; attempt < 2; attempt++) {
      await calendar.advanceWeek()
      expect(calendar.offersToAnswer).toEqual(['last_day'])
      expect(calendar.currentDate.slice(0, 10)).toBe('2025-01-08')
    }
    await useTransferStore().rejectOffer('last_day')
    await calendar.advanceWeek()
    expect(calendar.offersToAnswer).toEqual([])
    expect(calendar.currentDate.slice(0, 10)).toBe('2025-01-15')
  })

  it('only waits for an offer while the buyer can still register the player', async () => {
    const calendar = await createCareer('2025-04-20')
    const db = useActiveDb().activeDb.value!
    const [player] = await db.players.where('clubId').equals('flamengo').toArray()
    const offer = {
      playerId: player!.id,
      fromClubId: 'palmeiras',
      toClubId: 'flamengo',
      type: 'permanent' as const,
      fee: 1_000_000,
      salary: 10_000,
      contractYears: 3,
      status: 'pending' as const,
      date: '2025-02-20',
      responseDeadline: '2025-03-30',
    }
    const goTo = async (currentDate: string) => {
      await savesRepo.update(saveId, { currentDate })
      useSaveStore().updateCurrentSaveDate(currentDate)
    }
    // The window closes on 5 March, before the deadline: this is the last chance
    await goTo('2025-03-02T00:00:00.000Z')
    await db.transfer_offers.put({ ...offer, id: 'closing' })
    await calendar.advanceWeek()
    expect(calendar.offersToAnswer).toEqual(['closing'])
    expect(calendar.currentDate.slice(0, 10)).toBe('2025-03-02')

    // With the window closed it cannot be accepted, so the time passes and the offer leaves
    await goTo('2025-03-07T00:00:00.000Z')
    await db.transfer_offers.put({ ...offer, id: 'closing', responseDeadline: '2025-03-08' })
    await calendar.advanceWeek()
    expect(calendar.offersToAnswer).toEqual([])
    expect(calendar.currentDate.slice(0, 10)).toBe('2025-03-14')
    expect(await db.transfer_offers.get('closing')).toMatchObject({
      status: 'rejected',
      responseText: { key: 'transfers.reasons.buyerWindowClosed' },
    })
    expect(await db.inbox_messages.get('inbox_offer_expired_closing')).toBeDefined()
  })

  it('arranges a friendly, plays it and keeps it out of the tables', async () => {
    const calendar = await createCareer('2025-01-20')
    const db = useActiveDb().activeDb.value!
    const [week] = freeWeeks(calendar.upcomingMatches, 'flamengo', calendar.currentDate)
    const friendly = createFriendly({
      homeClubId: 'flamengo',
      awayClubId: 'palmeiras',
      week: week!,
      seasonId: '2025',
    })
    await calendar.scheduleFriendly(friendly)
    expect(calendar.isMatchFarAway).toBe(false)
    await calendar.cancelFriendly(friendly)
    expect(await db.matches.get(friendly.id)).toBeUndefined()

    await calendar.scheduleFriendly(friendly)
    expect(await calendar.advanceWeek()).toBe(friendly.id)
    const performances = (await db.players.where('clubId').equals('flamengo').toArray())
      .slice(0, 11)
      .map(({ id }) => ({
        playerId: id, minutesPlayed: 90, fitness: 60, goals: 0, assists: 0,
        yellowCards: 1, redCards: 0, injured: false, isHome: true,
      }))
    const live = (await db.matches.get(friendly.id))!
    await calendar.completeLiveMatch(friendly.id, {
      result: { homeGoals: 0, awayGoals: 0 },
      stats: live.stats!,
      events: [],
      tactics: live.tactics!,
      playerPerformances: performances,
    } as never)
    expect(await db.matches.get(friendly.id)).toMatchObject({
      status: 'simulated',
      competitionId: FRIENDLY_COMPETITION_ID,
      result: { homeGoals: 0, awayGoals: 0 },
    })
    const played = (await db.players.get(performances[0]!.playerId))!
    expect(played.discipline?.[FRIENDLY_COMPETITION_ID]).toBeUndefined()
    expect(played.history ?? []).toEqual([])
    const message = await db.inbox_messages.get(`inbox_match_${friendly.id}`)
    expect(message?.text?.subtitle).toEqual({ key: 'news.match.friendly' })
  })

  it('reminds of the backup half a season after the last one', async () => {
    const store = useSaveStore()
    store.currentSave = { ...newSave(), backupReminderOn: nextBackupReminder('2025-01-01T00:00:00.000Z') }
    await savesRepo.create(store.currentSave)
    expect(needsBackup(store.currentSave!)).toBe(false)
    expect(needsBackup({ ...store.currentSave!, currentDate: '2025-07-03T00:00:00.000Z' })).toBe(true)
    await store.setBackupReminder(saveId, nextBackupReminder('2025-07-03T00:00:00.000Z'))
    expect((await savesRepo.getById(saveId))?.backupReminderOn?.slice(0, 7)).toBe('2026-01')
  })

  it('guides the first career until it is dismissed', () => {
    useSaveStore().currentSave = newSave()
    const guide = useGuideStore()
    expect(guide.isShown).toBe(true)
    guide.complete('squad')
    guide.complete('squad')
    guide.complete('history')
    expect(guide.doneCount).toBe(1)
    guide.setShown(false)
    expect(guide.isShown).toBe(false)
    guide.setShown(true)
    expect(guide.doneCount).toBe(0)
  })
})
