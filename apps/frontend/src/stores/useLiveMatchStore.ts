import { defineStore } from 'pinia'
import { ref, watch } from 'vue'
import type { Match, MatchEvent, MatchSimulationSnapshot, MatchStats, Player } from '@eleven/shared-types'
import {
  createMatchSession,
  type ChangesLeft,
  type MatchSimulationSession,
  type TeamMatchInput,
  type TeamUpdate,
} from '@eleven/simulation-engine'
import { useCalendarStore } from '@/stores/useCalendarStore'
import { useMatchSettingsStore } from '@/stores/useMatchSettingsStore'
import { useSaveStore } from '@/stores/useSaveStore'
import { useAnswerEffects } from '@/composables/useAnswerEffects'
import { useActiveDb } from '@/composables/useActiveDb'
import type Dexie from 'dexie'
import type { Table } from 'dexie'
import { errorText } from '@/utils/gameText'

type SaveDatabase = Dexie & {
  matches: Table<Match, string>
  players: Table<Player, string>
}

const INITIAL_STATS: MatchStats = {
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
}

export const useLiveMatchStore = defineStore('liveMatch', () => {
  const activeMatchId = ref('')
  const activeSaveId = ref('')
  const minute = ref(0)
  const events = ref<MatchEvent[]>([])
  const score = ref({ homeGoals: 0, awayGoals: 0 })
  const stats = ref<MatchStats>({ ...INITIAL_STATS })
  const isRunning = ref(false)
  const isPaused = ref(false)
  const error = ref('')
  const currentTactics = ref<Match['tactics'] | null>(null)
  const playerPerformances = ref<NonNullable<Match['playerPerformances']>>([])
  /** Substitutions and stops that the managed club still has. */
  const changesLeft = ref<ChangesLeft | null>(null)
  const finished = ref(false)
  const isExtraTime = ref(false)
  const pressResolved = ref(false)
  /** A new match is opening; the state still shown belongs to the previous one. */
  const isPreparing = ref(false)
  /** The match is being played on the screen, which it takes whole. */
  const isOnScreen = ref(false)
  const managedClubId = ref('')
  /** The manager only wants the result of the match that is opening. */
  const wantsResult = ref(false)
  const { activeDb } = useActiveDb()
  let session: MatchSimulationSession | null = null
  let managesTeam = false
  let timer: number | undefined
  let tickInProgress = false
  let persistenceQueue = Promise.resolve()
  /** Ends when the finished match and its players are saved. */
  let completion: Promise<void> = Promise.resolve()

  function syncSession(): void {
    if (!session) return
    minute.value = session.minute
    events.value = session.events
    score.value = session.score
    stats.value = session.stats
    isExtraTime.value = session.isExtraTime
    currentTactics.value = session.tactics
    playerPerformances.value = session.performances
    changesLeft.value = managesTeam ? session.changesLeft(managedClubId.value) : null
  }

  function persistSnapshot(): Promise<void> {
    if (!session || finished.value) return Promise.resolve()
    const currentSession = session
    const matchId = activeMatchId.value
    const saveId = activeSaveId.value
    const snapshot = currentSession.snapshot()
    const task = async () => {
      if (
        session !== currentSession ||
        activeMatchId.value !== matchId ||
        useSaveStore().currentSave?.id !== saveId
      ) {
        return
      }
      const db = activeDb.value as SaveDatabase | null
      if (!db) throw new Error('No active save is available to persist the live match')
      const updated = await db.matches.update(matchId, {
        liveState: snapshot,
        events: snapshot.events,
        stats: snapshot.stats,
        tactics: {
          home: snapshot.homeTeam.tactics,
          away: snapshot.awayTeam.tactics,
        },
      })
      if (updated === 0) throw new Error(`Live match "${matchId}" no longer exists`)
    }

    persistenceQueue = persistenceQueue.then(task).catch((cause) => {
      error.value = errorText(cause)
      isRunning.value = false
      stopTimer()
    })
    return persistenceQueue
  }

  async function tick(): Promise<void> {
    if (!session || tickInProgress || isPaused.value || finished.value) return
    if (useSaveStore().currentSave?.id !== activeSaveId.value) {
      stopTimer()
      session = null
      isRunning.value = false
      return
    }
    tickInProgress = true
    try {
      session.advanceMinute()
      syncSession()
      if (session.finished && session.finalResult) {
        finished.value = true
        isRunning.value = false
        stopTimer()
        completion = useCalendarStore().completeLiveMatch(activeMatchId.value, session.finalResult)
        await completion
      } else {
        await persistSnapshot()
      }
    } catch (cause) {
      error.value = errorText(cause)
      isRunning.value = false
      stopTimer()
    } finally {
      tickInProgress = false
    }
  }

  function stopTimer(): void {
    if (timer !== undefined) {
      window.clearInterval(timer)
      timer = undefined
    }
  }

  function startTimer(): void {
    stopTimer()
    if (finished.value) return
    isRunning.value = true
    timer = window.setInterval(() => {
      void tick()
    }, useMatchSettingsStore().minuteInterval)
  }

  watch(
    () => useMatchSettingsStore().minuteInterval,
    () => {
      if (session && isRunning.value && !isPaused.value && !finished.value) startTimer()
    },
  )

  async function startMatch(
    match: Match,
    arg2: string | TeamMatchInput,
    arg3: string | TeamMatchInput,
    arg4?: string | MatchSimulationSnapshot,
    arg5?: string,
    arg6?: MatchSimulationSnapshot,
  ): Promise<void> {
    let clubId: string
    let saveId: string
    let snapshot: MatchSimulationSnapshot | undefined

    if (typeof arg2 === 'object') {
      // Called with (match, home, away, clubId, saveId, snapshot)
      clubId = arg4 as string
      saveId = arg5 as string
      snapshot = arg6
    } else {
      // Called with (match, clubId, saveId, snapshot)
      clubId = arg2
      saveId = arg3 as string
      snapshot = arg4 as MatchSimulationSnapshot | undefined
    }

    if (activeMatchId.value === match.id && activeSaveId.value === saveId && session) {
      if (!isRunning.value && !finished.value && !isPaused.value) startTimer()
      return
    }
    stopTimer()
    persistenceQueue = Promise.resolve()
    session = createMatchSession(match, match.seed, snapshot ?? match.liveState)
    activeMatchId.value = match.id
    activeSaveId.value = saveId
    managedClubId.value = clubId
    managesTeam = [match.homeClubId, match.awayClubId].includes(clubId)
    if (managesTeam) session.takeCharge(clubId)
    minute.value = 0
    isExtraTime.value = false
    events.value = []
    score.value = { homeGoals: 0, awayGoals: 0 }
    stats.value = { ...INITIAL_STATS }
    currentTactics.value = session.tactics
    playerPerformances.value = []
    finished.value = false
    pressResolved.value = false
    isPaused.value = false
    error.value = ''
    syncSession()
    await persistSnapshot()
    if (error.value) return
    startTimer()
  }

  function prepareMatch(onlyResult = false): void {
    wantsResult.value = onlyResult
    stopTimer()
    session = null
    activeMatchId.value = ''
    finished.value = false
    pressResolved.value = false
    isPreparing.value = true
  }

  function pause(): void {
    isPaused.value = true
    isRunning.value = false
    stopTimer()
  }

  function resume(): void {
    if (finished.value || !session) return
    isPaused.value = false
    startTimer()
  }

  /** Substitutions and tactics of the managed club, accepted or refused together. */
  async function changeTeam(update: TeamUpdate): Promise<void> {
    if (!session || !managesTeam) throw new Error('No live match is available')
    session.changeTeam(managedClubId.value, update)
    syncSession()
    await persistSnapshot()
  }

  /** The assistant takes the team as it is and makes the changes that are left until the end. */
  function finishImmediately(): void {
    if (!session || finished.value) return
    wantsResult.value = false
    if (managesTeam) session.handOver(managedClubId.value)
    while (!session.finished) session.advanceMinute()
    syncSession()
    finished.value = true
    isRunning.value = false
    stopTimer()
    const finalResult = session.finalResult
    if (finalResult) {
      completion = persistenceQueue
        .then(() => useCalendarStore().completeLiveMatch(activeMatchId.value, finalResult))
        .catch((cause) => {
          error.value = errorText(cause)
        })
    }
  }

  /** The answer to the press reaches the squad after the match changed its morale. */
  async function resolvePress(moraleDelta: number, boardDelta = 0): Promise<void> {
    pressResolved.value = true
    const db = activeDb.value as SaveDatabase | null
    const clubId = managedClubId.value
    try {
      await completion
      await db?.players
        .where('clubId')
        .equals(clubId)
        .modify((player) => {
          player.morale = Math.max(0, Math.min(100, player.morale + moraleDelta))
        })
      await useAnswerEffects().reachBoard(boardDelta)
    } catch (cause) {
      error.value = errorText(cause)
    }
  }

  /** The finished match as saved, with the penalty shootout of a cup tie. */
  async function savedMatch(): Promise<Match | undefined> {
    const matchId = activeMatchId.value
    try {
      await completion
      return await (activeDb.value as SaveDatabase | null)?.matches.get(matchId)
    } catch {
      return undefined // Whoever saves the match already reports the error
    }
  }

  function delegatePress(): void {
    pressResolved.value = true
  }

  return {
    activeMatchId,
    activeSaveId,
    managedClubId,
    minute,
    events,
    score,
    stats,
    isRunning,
    isPaused,
    error,
    currentTactics,
    playerPerformances,
    changesLeft,
    finished,
    pressResolved,
    isExtraTime,
    isPreparing,
    isOnScreen,
    wantsResult,
    prepareMatch,
    startMatch,
    pause,
    resume,
    changeTeam,
    finishImmediately,
    resolvePress,
    savedMatch,
    delegatePress,
  }
})
