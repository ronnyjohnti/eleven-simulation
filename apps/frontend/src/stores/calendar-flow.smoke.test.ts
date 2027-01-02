import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import type { Club, Competition, Match, Player, Save } from '@eleven/shared-types'
import {
  calculateWeeklyFinances,
  simulateMatch,
  injuryLength,
} from '@eleven/simulation-engine'
import { useActiveDb } from '@/composables/useActiveDb'
import { useCalendarStore } from './useCalendarStore'
import { useSaveStore } from './useSaveStore'
import { useLiveMatchStore } from './useLiveMatchStore'
import { useMatchSettingsStore } from './useMatchSettingsStore'
import { useTrainingStore } from './useTrainingStore'
import { useTransferStore } from './useTransferStore'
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

describe('calendar save flow', () => {
  let saveId: string

  beforeEach(() => {
    setActivePinia(createPinia())
    saveId = `calendar-test-${Date.now()}-${Math.floor(Math.random() * 1_000_000)}`
  })

  afterEach(async () => {
    const { activeDb, setActiveSaveId } = useActiveDb()
    activeDb.value?.close()
    setActiveSaveId(null)
    await Dexie.delete(`ElevenSimulation__${saveId}`)
    await savesRepo.delete(saveId)
  })

  it('creates fixtures and simulates a round when advancing', async () => {
    const save: Save = {
      id: saveId,
      name: 'Calendar test',
      version: '1.0',
      createdAt: '2025-01-01T00:00:00.000Z',
      updatedAt: '2025-01-01T00:00:00.000Z',
      currentDate: '2025-01-01T00:00:00.000Z',
      playerClubId: 'flamengo',
      careerMode: 'manager',
      gender: 'male',
      seasons: [],
    }

    const saveStore = useSaveStore()
    await saveStore.createSave(save, {
      databaseId: 'eleven-vanilla',
      leagueId: 'br-serie-a',
      clubId: save.playerClubId,
      startDate: save.currentDate,
    })

    const { activeDb } = useActiveDb()
    // A career from before each club had its own budget gets the real one when it is opened
    const clubsTable = activeDb.value!.table('clubs')
    const realBudgets = [saveStore.playerClub!.finances.transferBudget]
    const oldClub = structuredClone(await clubsTable.get(save.playerClubId))
    oldClub.finances.transferBudget = oldClub.reputation * 10_000
    await clubsTable.put(oldClub)
    // And players from before they had their own potential and value get the current ones
    const oldPlayers = activeDb.value!.table('players')
    const newPlayer = await oldPlayers.where('clubId').equals(save.playerClubId).first()
    const { consistency, bigGamePerformance } = newPlayer.hidden
    const oldHidden = { consistency, bigGamePerformance, potential: 99 }
    await oldPlayers.put({ ...newPlayer, value: 123, hidden: oldHidden })
    await saveStore.loadSave(save.id)
    expect(await oldPlayers.get(newPlayer.id)).toEqual(newPlayer)
    expect(newPlayer.hidden.individualPotential).toBe(true)
    realBudgets.push(saveStore.playerClub!.finances.transferBudget)
    expect(realBudgets).toEqual([56_400_000, 56_400_000])

    const matchesTable = activeDb.value!.table('matches') as Dexie.Table<Match, string>
    // A match that goes live while the career is still opening is not put back as scheduled
    const firstMatch = (await matchesTable.where('competitionId').equals('br-serie-a').first())!
    const matchesRead = new Promise<void>((resolve) => {
      const onRead = (match: Match) => {
        matchesTable.hook('reading').unsubscribe(onRead)
        resolve()
        return match
      }
      matchesTable.hook('reading', onRead)
    })
    const opening = saveStore.loadSave(save.id)
    await matchesRead
    await matchesTable.update(firstMatch.id, { status: 'live' })
    await opening
    expect((await matchesTable.get(firstMatch.id))?.status).toBe('live')
    await matchesTable.put(firstMatch)

    const competitionTable = activeDb.value!.table('competitions') as Dexie.Table<
      Competition,
      string
    >
    expect(await matchesTable.where('competitionId').equals('br-serie-a').count()).toBe(380)
    expect(await matchesTable.where('competitionId').equals('br-serie-b').count()).toBe(380)
    expect(await competitionTable.get('br-copa')).toBeDefined()
    expect((await competitionTable.get('br-serie-a'))?.rounds).toHaveLength(38)

    const calendarStore = useCalendarStore()
    const trainingStore = useTrainingStore()
    await trainingStore.loadCurrentPlan()
    await trainingStore.setFocus('rest')
    await trainingStore.setIntensity(100)
    const flamengoPlayersBeforeRound = await activeDb
      .value!.table('players')
      .where('clubId')
      .equals('flamengo')
      .toArray()
    const trainedPlayerBeforeRound = flamengoPlayersBeforeRound[0]
    if (!trainedPlayerBeforeRound) throw new Error('Expected the managed club to have players')
    const trainingPlan = await activeDb.value!.table('training_plans').get('flamengo')
    expect(trainingPlan).toMatchObject({ focus: 'rest', intensity: 100 })
    const managedClubBeforeRound = await activeDb.value!.table('clubs').get(save.playerClubId)
    if (!managedClubBeforeRound) throw new Error('Expected the managed club to exist')
    const scheduledFixtures = (await matchesTable.toArray()).filter(
      (match) => match.status === 'scheduled' && Date.parse(match.date) < Date.parse('2025-01-08'),
    )
    const expectedWeeklyFinance = calculateWeeklyFinances(
      managedClubBeforeRound,
      flamengoPlayersBeforeRound,
      {
        date: '2025-01-08T00:00:00.000Z',
        homeMatch: scheduledFixtures.some((match) => match.homeClubId === save.playerClubId),
      },
    )

    const liveMatchId = await calendarStore.advanceWeek()
    expect(liveMatchId).toBeTruthy()
    const weeklyOffers = await activeDb.value!.table('transfer_offers').toArray()
    expect(weeklyOffers).toHaveLength(1)
    expect(weeklyOffers[0]).toMatchObject({
      toClubId: save.playerClubId,
      status: 'pending',
      date: '2025-01-08T00:00:00.000Z',
    })
    /** Matches whose report has who played and the numbers of both teams. */
    const reportedMatches = async () =>
      new Set(
        (await activeDb.value!.match_reports.toArray())
          .filter(({ home, away, stats }) => home.lineup.length + away.lineup.length === 22 && stats.length)
          .map(({ id }) => id),
      )
    let updatedMatches = await matchesTable.toArray()
    const liveMatch = updatedMatches.find((match) => match.status === 'live')
    expect(liveMatch?.id).toBe(liveMatchId)
    // The luck of each match is only drawn when it begins
    const seeds = new Map(updatedMatches.map(({ id, seed }) => [id, seed]))
    const redrawn = scheduledFixtures.filter(({ id, seed }) => seeds.get(id) !== seed)
    expect(redrawn.map(({ id }) => id)).toContain(liveMatchId)
    expect(redrawn.length).toBeGreaterThan(scheduledFixtures.length / 2)
    let completed = updatedMatches.filter(
      (match) => match.status === 'simulated' && match.competitionId === 'br-serie-a',
    )
    expect(completed).toHaveLength(9)
    let reported = await reportedMatches()
    expect(
      updatedMatches.filter(
        (match) => match.status === 'simulated' && match.competitionId === 'br-serie-b',
      ),
    ).toHaveLength(10)
    // The cup has its own calendar and only begins in February
    const cupMatches = updatedMatches.filter((match) => match.competitionId === 'br-copa')
    expect(cupMatches).toHaveLength(20)
    expect(
      cupMatches.every((match) => match.status === 'scheduled' && match.date >= '2025-02-15'),
    ).toBe(true)
    const standingsBeforeLiveMatch = (await competitionTable.get('br-serie-a'))?.standings ?? []
    expect(standingsBeforeLiveMatch.filter((standing) => standing.played === 0)).toHaveLength(2)
    expect(
      completed.every(
        (match) => match.result && !match.events && reported.has(match.id),
      ),
    ).toBe(true)

    if (!liveMatch) throw new Error('Expected the managed club fixture to be live')
    const trainedPlayerAfterRound = await activeDb
      .value!.table('players')
      .get(trainedPlayerBeforeRound.id)
    expect(trainedPlayerAfterRound?.fitness).toBe(
      Math.min(100, trainedPlayerBeforeRound.fitness / 2 + 50 + 10),
    )
    const managedClubAfterRound = await activeDb.value!.table('clubs').get(save.playerClubId)
    expect(managedClubAfterRound?.finances.balance).toBe(expectedWeeklyFinance.balance)
    expect(managedClubAfterRound?.finances.weeklyWage).toBe(expectedWeeklyFinance.weeklyWages)
    const activeDatabase = activeDb.value
    if (!activeDatabase) throw new Error('Expected the save database to be open')
    const [homePlayers, awayPlayers] = await Promise.all([
      activeDatabase.table('players').where('clubId').equals(liveMatch.homeClubId).toArray(),
      activeDatabase.table('players').where('clubId').equals(liveMatch.awayClubId).toArray(),
    ])
    const homeInput = {
      clubId: liveMatch.homeClubId,
      tactics: liveMatch.tactics!.home,
      players: homePlayers,
    }
    const awayInput = {
      clubId: liveMatch.awayClubId,
      tactics: liveMatch.tactics!.away,
      players: awayPlayers,
    }
    useMatchSettingsStore().setDuration('very-fast')
    const liveStore = useLiveMatchStore()
    await liveStore.startMatch(liveMatch, homeInput, awayInput, save.playerClubId, save.id)
    await new Promise((resolve) => window.setTimeout(resolve, 100))
    liveStore.pause()
    await new Promise((resolve) => window.setTimeout(resolve, 30))
    const savedLiveMatch = await matchesTable.get(liveMatch.id)
    expect(savedLiveMatch?.liveState?.minute).toBeGreaterThan(0)
    if (!savedLiveMatch?.liveState) throw new Error('Expected the live match snapshot to be saved')

    setActivePinia(createPinia())
    useSaveStore().currentSave = save
    const resumedLiveStore = useLiveMatchStore()
    await resumedLiveStore.startMatch(
      savedLiveMatch,
      homeInput,
      awayInput,
      save.playerClubId,
      save.id,
    )
    expect(resumedLiveStore.minute).toBe(savedLiveMatch?.liveState?.minute)
    resumedLiveStore.pause()

    const liveResult = simulateMatch(homeInput, awayInput, liveMatch.seed)
    const affectedPlayer = homePlayers[0]
    if (!affectedPlayer) throw new Error('Expected the home club to have players')
    const resultWithConsequences = {
      ...liveResult,
      result: { homeGoals: 2, awayGoals: 0 },
      events: [
        ...liveResult.events,
        {
          minute: 17,
          type: 'goal' as const,
          playerId: affectedPlayer.id,
          clubId: liveMatch.homeClubId,
          description: 'Goal',
        },
        {
          minute: 72,
          type: 'red_card' as const,
          playerId: affectedPlayer.id,
          clubId: liveMatch.homeClubId,
          description: 'Red card',
        },
        {
          minute: 81,
          type: 'injury' as const,
          playerId: affectedPlayer.id,
          clubId: liveMatch.homeClubId,
          description: 'Injury',
        },
      ],
      playerPerformances: liveResult.playerPerformances.map((performance) =>
        performance.playerId === affectedPlayer.id
          ? {
              ...performance,
              minutesPlayed: 90,
              goals: 1,
              redCards: 1,
              injured: true,
              fitness: 72,
            }
          : performance,
      ),
    }
    await calendarStore.completeLiveMatch(liveMatch.id, resultWithConsequences)
    const playersTable = activeDatabase.table('players') as Dexie.Table<Player, string>
    const affectedPlayerAfterMatch = await playersTable.get(affectedPlayer.id)
    expect(affectedPlayerAfterMatch?.fitness).toBe(72)
    expect(affectedPlayerAfterMatch?.injuryMatchesRemaining).toBe(
      injuryLength(liveMatch.id, affectedPlayer.id),
    )
    expect(affectedPlayerAfterMatch?.discipline?.['br-serie-a']?.suspensionMatchesRemaining).toBe(1)
    expect(affectedPlayerAfterMatch?.history[0]).toMatchObject({
      appearances: 1,
      goals: 1,
    })
    updatedMatches = await matchesTable.toArray()
    completed = updatedMatches.filter(
      (match) => match.status === 'simulated' && match.competitionId === 'br-serie-a',
    )
    const standings = (await competitionTable.get('br-serie-a'))?.standings
    expect(completed).toHaveLength(10)
    reported = await reportedMatches()
    expect(
      completed.every(
        (match) => match.result && !match.events && reported.has(match.id),
      ),
    ).toBe(true)
    expect(standings?.every((standing) => standing.played === 1)).toBe(true)
    const totalPoints = standings?.reduce((points, standing) => points + standing.points, 0) ?? 0
    expect(totalPoints).toBeGreaterThanOrEqual(20)
    expect(totalPoints).toBeLessThanOrEqual(30)
    expect(
      standings?.every((standing, index, table) => {
        const next = table[index + 1]
        if (!next) return true
        const goalDifference = standing.goalsFor - standing.goalsAgainst
        const nextGoalDifference = next.goalsFor - next.goalsAgainst
        return (
          standing.points > next.points ||
          (standing.points === next.points &&
            (goalDifference > nextGoalDifference ||
              (goalDifference === nextGoalDifference && standing.goalsFor >= next.goalsFor)))
        )
      }),
    ).toBe(true)
    expect(saveStore.currentSave?.currentDate).toBe('2025-01-08T00:00:00.000Z')

    const nextLiveMatchId = await calendarStore.advanceWeek()
    if (!nextLiveMatchId) throw new Error('Expected the next managed-club match to be created')
    const nextLiveMatch = await matchesTable.get(nextLiveMatchId)
    if (!nextLiveMatch) throw new Error('Expected the next managed-club match to be live')
    const managedTactics =
      nextLiveMatch.homeClubId === save.playerClubId
        ? nextLiveMatch.tactics!.home
        : nextLiveMatch.tactics!.away
    expect(managedTactics.lineup.some((entry) => entry.playerId === affectedPlayer.id)).toBe(false)
    expect(managedTactics.substitutes).not.toContain(affectedPlayer.id)

    // Saved texts are keys, so the career can be read in any language
    const inbox = await activeDb.value!.inbox_messages.toArray()
    expect(inbox.map((message) => message.id.replace(/_[^_]*$/, ''))).toContain('inbox_welcome')
    expect(inbox.some((message) => message.id === `inbox_match_${liveMatch.id}`)).toBe(true)
    expect(inbox.filter((message) => !message.text || message.title)).toEqual([])
    const managedClub = await activeDb.value!.clubs.get(save.playerClubId)
    const entries = [...managedClub!.finances.revenues, ...managedClub!.finances.expenses]
    expect(entries.length).toBeGreaterThan(0)
    expect(entries.filter((entry) => !entry.text || entry.description)).toEqual([])

    const transferStore = useTransferStore()
    await transferStore.loadTransferData(save.playerClubId)
    const incomingOffer = transferStore.offers.find(
      (offer) => offer.toClubId === save.playerClubId && offer.status === 'pending',
    )
    if (!incomingOffer) throw new Error('Expected an AI transfer offer for the managed club')
    const buyerTable = activeDatabase.table('clubs') as Dexie.Table<Club, string>
    const buyingClubBefore = await buyerTable.get(incomingOffer.fromClubId)
    if (!buyingClubBefore) throw new Error('Expected the AI buying club to exist')
    const fundedBuyer = {
      ...buyingClubBefore,
      finances: {
        ...buyingClubBefore.finances,
        balance: Math.max(buyingClubBefore.finances.balance, incomingOffer.fee),
        // Enough for the offer whatever the club already owes from other signings
        transferBudget: buyingClubBefore.finances.transferBudget + 1_000_000_000,
      },
    }
    await buyerTable.put(fundedBuyer)
    await transferStore.acceptOffer(incomingOffer.id)
    expect(await playersTable.get(incomingOffer.playerId)).toMatchObject({
      clubId: incomingOffer.fromClubId,
      salary: incomingOffer.salary,
    })
    expect((await activeDatabase.table('clubs').get(save.playerClubId))?.playerIds).not.toContain(
      incomingOffer.playerId,
    )
    expect(
      transferStore.obligations.some(
        (obl) => obl.playerId === incomingOffer.playerId && obl.originalFee === incomingOffer.fee,
      ),
    ).toBe(true)
    expect(transferStore.offers.find((offer) => offer.id === incomingOffer.id)?.status).toBe(
      'accepted',
    )
    expect(transferStore.history.some((record) => record.playerId === incomingOffer.playerId)).toBe(
      true,
    )
  }, 300_000)
})
