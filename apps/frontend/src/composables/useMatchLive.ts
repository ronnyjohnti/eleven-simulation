import { computed, onUnmounted, ref, watch } from 'vue'
import { onBeforeRouteLeave, useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type {
  Competition,
  Club,
  Match,
  MatchEvent,
  MatchStats,
  Player,
  PlayerMatchPerformance,
} from '@eleven/shared-types'
import {
  EXTRA_TIME_MINUTES,
  MATCH_MINUTES,
  getDisciplineRules,
  getMatchSuspensions,
  type TeamUpdate,
} from '@eleven/simulation-engine'
import competitionsRepo from '@/db/repositories/competitionsRepo'
import matchesRepo from '@/db/repositories/matchesRepo'
import clubsRepo from '@/db/repositories/clubsRepo'
import playersRepo from '@/db/repositories/playersRepo'
import { useCupDecision } from '@/composables/useCupDecision'
import { useMatchTeams } from '@/composables/useMatchTeams'
import { useSaveStore } from '@/stores/useSaveStore'
import { useLiveMatchStore } from '@/stores/useLiveMatchStore'
import { useMatchSettingsStore, type MatchDuration } from '@/stores/useMatchSettingsStore'
import { calculatePerformanceRating } from '@/utils/matchPitchSlots'
import { errorText } from '@/utils/gameText'
import { formatPoints } from '@/utils/formatters'
import { describeMatchStats, statsAtShare } from '@/utils/matchStats'
import { postMatchPress } from '@/utils/pressConference'

const HALF_TIME = 45
const FIRST_EXTRA_HALF_END = 105

function createEmptyStats(): MatchStats {
  return {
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
}

export function useMatchLive() {
  const { t, locale } = useI18n()
  const route = useRoute()
  const router = useRouter()
  const saveStore = useSaveStore()
  const liveMatch = useLiveMatchStore()
  const matchSettings = useMatchSettingsStore()

  // State
  const loading = ref(true)
  const match = ref<Match | null>(null)
  const matchError = ref('')
  const isLiveMatch = ref(false)
  const isTacticsOpen = ref(false)
  const tacticsError = ref('')
  const tacticsPlayerId = ref('')
  const competition = ref<Competition>()
  const playerDirectory = ref(new Map<string, Player>())
  const homeClub = ref<Club | null>(null)
  const awayClub = ref<Club | null>(null)
  const allEvents = ref<MatchEvent[]>([])
  const displayedEvents = ref<MatchEvent[]>([])
  const matchFinished = ref(false)
  const currentHomeGoals = ref(0)
  const currentAwayGoals = ref(0)
  const currentMinute = ref(0)
  const replayStats = ref<MatchStats>(createEmptyStats())
  const selectedPressIndex = ref<number | null>(null)
  const pressFeedbackMessage = ref('')

  let eventTimer: number | undefined

  const homeClubName = computed(
    () => homeClub.value?.name || match.value?.homeClubId || '',
  )
  const awayClubName = computed(
    () => awayClub.value?.name || match.value?.awayClubId || '',
  )

  const isManagedTeamInMatch = computed(
    () =>
      Boolean(match.value) &&
      (match.value?.homeClubId === saveStore.currentSave?.playerClubId ||
        match.value?.awayClubId === saveStore.currentSave?.playerClubId),
  )

  const currentStats = computed(() => (isLiveMatch.value ? liveMatch.stats : replayStats.value))

  const hasExtraTime = computed(() =>
    isLiveMatch.value ? liveMatch.isExtraTime : Boolean(match.value?.result?.extraTime),
  )
  const lastMinute = computed(() => (hasExtraTime.value ? EXTRA_TIME_MINUTES : MATCH_MINUTES))

  const currentMinuteFormatted = computed(() =>
    matchFinished.value
      ? `${lastMinute.value}'`
      : `${String(currentMinute.value).padStart(2, '0')}:00`,
  )

  const currentPeriodLabel = computed(() => {
    if (matchFinished.value) return t('match.periods.finished')
    if (currentMinute.value <= 45) return t('match.periods.first')
    if (currentMinute.value < MATCH_MINUTES || !hasExtraTime.value) return t('match.periods.second')
    return t(
      currentMinute.value <= FIRST_EXTRA_HALF_END
        ? 'match.periods.firstExtra'
        : 'match.periods.secondExtra',
    )
  })

  const homeGoalEvents = computed(() =>
    allEvents.value.filter((e) => e.type === 'goal' && e.clubId === match.value?.homeClubId),
  )

  const awayGoalEvents = computed(() =>
    allEvents.value.filter((e) => e.type === 'goal' && e.clubId === match.value?.awayClubId),
  )

  const latestEventText = computed(() => {
    const latest = displayedEvents.value[displayedEvents.value.length - 1]
    return latest ? describeEvent(latest) : ''
  })

  const matchPerformances = computed(
    () => match.value?.playerPerformances ?? liveMatch.playerPerformances,
  )

  function playerName(playerId: string): string {
    const player = playerDirectory.value.get(playerId)
    return player?.displayName || player?.name || playerId
  }

  function getClubName(clubId: string): string {
    if (clubId === match.value?.homeClubId) return homeClubName.value
    if (clubId === match.value?.awayClubId) return awayClubName.value
    return clubId
  }

  const { shootout, shootoutRevealed, penalties, decisionLines } = useCupDecision({
    match,
    competition,
    isLiveMatch,
    matchFinished,
    hasExtraTime,
    homeGoals: currentHomeGoals,
    awayGoals: currentAwayGoals,
    clubName: getClubName,
  })

  function teamNameForPlayer(playerId: string): string {
    const isHome = matchPerformances.value.find((p) => p.playerId === playerId)?.isHome
    if (isHome !== undefined) return isHome ? homeClubName.value : awayClubName.value
    const clubId = playerDirectory.value.get(playerId)?.clubId
    if (clubId === match.value?.homeClubId) return homeClubName.value
    if (clubId === match.value?.awayClubId) return awayClubName.value
    return '—'
  }

  function performanceRating(performance: PlayerMatchPerformance): number {
    if (performance.rating !== undefined) return performance.rating
    const playerClubId = playerDirectory.value.get(performance.playerId)?.clubId
    const isHome = playerClubId === match.value?.homeClubId
    const won = isHome
      ? currentHomeGoals.value > currentAwayGoals.value
      : currentAwayGoals.value > currentHomeGoals.value
    const lost = isHome
      ? currentHomeGoals.value < currentAwayGoals.value
      : currentAwayGoals.value < currentHomeGoals.value
    return calculatePerformanceRating(performance, won, lost)
  }

  const teams = useMatchTeams({
    match,
    isLiveMatch,
    displayedEvents,
    playerDirectory,
    performances: matchPerformances,
    ratingOf: performanceRating,
    playerName,
  })

  const tacticalAdviceText = computed(() => {
    const own = teams.managedRows.value.filter(({ hasLeft }) => !hasLeft)
    const tired = own.find(({ condition }) => condition !== null && condition < 70)
    if (tired) {
      return t('match.advice.tired', { player: tired.name, condition: tired.condition ?? 0 })
    }
    const booked = own.find(({ yellowCards }) => yellowCards > 0)
    if (booked) return t('match.advice.booked', { player: booked.name })
    return userGoalDifference.value < 0 ? t('match.advice.losing') : t('match.advice.balanced')
  })

  const verticalStatsList = computed(() => describeMatchStats(currentStats.value, t))

  const rankedPerformances = computed(() =>
    matchPerformances.value
      .filter((performance) => performance.minutesPlayed > 0)
      .map((performance) => ({ performance, rating: performanceRating(performance) }))
      .sort(
        (a, b) =>
          b.rating - a.rating ||
          b.performance.minutesPlayed - a.performance.minutesPlayed ||
          playerName(a.performance.playerId).localeCompare(playerName(b.performance.playerId)),
      ),
  )

  const playerOfTheMatch = computed(() =>
    rankedPerformances.value.find((item) => item.performance.minutesPlayed > 0),
  )

  /** Goals for minus goals against the managed club, or penalties when they decided the tie. */
  const userGoalDifference = computed(() => {
    const clubId = saveStore.currentSave?.playerClubId
    if (!clubId || !match.value) return 0
    const difference = penalties.value
      ? penalties.value.home - penalties.value.away
      : currentHomeGoals.value - currentAwayGoals.value
    return match.value.homeClubId === clubId ? difference : -difference
  })

  const press = computed(() => {
    const clubId = saveStore.currentSave?.playerClubId
    if (!match.value || !clubId) return null
    return postMatchPress(
      { ...match.value, events: allEvents.value },
      {
        homeGoals: currentHomeGoals.value,
        awayGoals: currentAwayGoals.value,
        ...(penalties.value ? { penalties: penalties.value } : {}),
      },
      clubId,
    )
  })

  const pressQuestionText = computed(() => (press.value ? t(press.value.questionKey) : ''))

  const pressAnswers = computed(() =>
    (press.value?.answers ?? []).map(({ key, moraleDelta, boardConfidenceDelta }) => ({
      text: t(key),
      impact: [
        t('match.press.impact', { value: formatPoints(moraleDelta, locale.value) }),
        ...(boardConfidenceDelta
          ? [t('match.press.boardImpact', { value: formatPoints(boardConfidenceDelta, locale.value) })]
          : []),
      ].join(' • '),
      moraleDelta,
      boardConfidenceDelta,
    })),
  )

  const matchSuspendedPlayers = computed(() => {
    const current = match.value
    if (!current) return []
    // Records already include a finished match, so only its sendings-off can be recovered
    const playersBefore =
      current.status === 'simulated' ? [] : [...playerDirectory.value.values()]
    const suspensions =
      current.suspensions ??
      getMatchSuspensions(
        { ...current, events: allEvents.value },
        matchPerformances.value,
        playersBefore,
        getDisciplineRules(current.competitionId, competition.value),
      )
    return suspensions.map(({ playerId, clubId, matches, reason }) => ({
      playerId,
      player: playerDirectory.value.get(playerId),
      clubId,
      isRedCard: reason === 'red_card',
      reason: t('match.postMatch.suspensionLength', {
        reason: t(
          reason === 'red_card'
            ? 'match.postMatch.actionRedCard'
            : 'match.postMatch.yellowAccumulation',
        ),
        count: matches,
      }),
    }))
  })

  const matchInjuredPlayers = computed(() => {
    const injured: Array<{
      playerId: string
      player?: Player | undefined
      clubId: string
      minute?: number | undefined
    }> = []

    for (const perf of matchPerformances.value) {
      if (perf.injured) {
        const player = playerDirectory.value.get(perf.playerId)
        const injuryEv = allEvents.value.find(
          (e) => e.type === 'injury' && e.playerId === perf.playerId,
        )
        injured.push({
          playerId: perf.playerId,
          player,
          clubId: player?.clubId ?? (injuryEv?.clubId || ''),
          minute: injuryEv?.minute,
        })
      }
    }

    for (const ev of allEvents.value) {
      if (ev.type === 'injury' && ev.playerId && !injured.some((inj) => inj.playerId === ev.playerId)) {
        injured.push({
          playerId: ev.playerId,
          player: playerDirectory.value.get(ev.playerId),
          clubId: ev.clubId,
          minute: ev.minute,
        })
      }
    }

    return injured
  })

  /** The saved description is in English: the text is built from the event itself. */
  function describeEvent(event: MatchEvent): string {
    const player = event.playerId ? playerName(event.playerId) : '—'
    const related = event.relatedPlayerId ? playerName(event.relatedPlayerId) : '—'
    const club = event.clubId === match.value?.homeClubId ? homeClubName.value : awayClubName.value
    switch (event.type) {
      case 'goal':
        return event.relatedPlayerId
          ? t('match.commentary.goalAssisted', { player, club, assister: related })
          : t('match.events.goal', { player, club })
      case 'yellow_card':
        return t('match.events.yellowCard', { player })
      case 'red_card':
        return t('match.events.redCard', { player })
      case 'substitution':
        return t('match.events.substitution', { out: related, in: player, minute: event.minute })
      case 'injury':
        return t('match.events.injury', { player })
      default:
        return t('match.commentary.counterAttack', { club })
    }
  }

  const canChangeTeam = computed(
    () => isLiveMatch.value && isManagedTeamInMatch.value && !matchFinished.value,
  )
  /** The period has ended and the next one has not started. */
  const isBreak = computed(
    () =>
      isLiveMatch.value &&
      (currentMinute.value === HALF_TIME ||
        (hasExtraTime.value && currentMinute.value === MATCH_MINUTES)),
  )
  /** Who of the managed club has just been hurt and can still be replaced. */
  const hurtPlayerId = computed(() => {
    const left = liveMatch.changesLeft
    if (!canChangeTeam.value || !left?.canStop || left.substitutions === 0) return ''
    const hurt = liveMatch.events.find(
      ({ type, minute, clubId }) =>
        type === 'injury' && minute === liveMatch.minute && clubId === liveMatch.managedClubId,
    )?.playerId
    const isPlaying = teams.managedRows.value.some(({ id, hasLeft }) => id === hurt && !hasLeft)
    return hurt && isPlaying ? hurt : ''
  })
  /** Why the tactics window opened by itself. */
  const breakLabel = computed(() => {
    if (hurtPlayerId.value) {
      return t('match.tacticsWindow.hurt', { player: playerName(hurtPlayerId.value) })
    }
    if (!isBreak.value) return ''
    return t(
      currentMinute.value === HALF_TIME ? 'match.halftime' : 'match.tacticsWindow.extraTimeBreak',
    )
  })
  let wasPausedBefore = false

  function openTactics(playerId = '') {
    if (!canChangeTeam.value || isTacticsOpen.value) return
    wasPausedBefore = liveMatch.isPaused
    liveMatch.pause()
    tacticsPlayerId.value = playerId
    tacticsError.value = ''
    isTacticsOpen.value = true
  }

  function closeTactics() {
    isTacticsOpen.value = false
    if (!wasPausedBefore && !matchFinished.value) liveMatch.resume()
  }

  async function confirmTactics(update: TeamUpdate) {
    try {
      await liveMatch.changeTeam(update)
      closeTactics()
    } catch (cause) {
      tacticsError.value = errorText(cause)
    }
  }

  function toggleSimPlayback() {
    if (!isLiveMatch.value || matchFinished.value) return
    if (liveMatch.isPaused) liveMatch.resume()
    else liveMatch.pause()
  }

  function setSimSpeed(duration: MatchDuration) {
    matchSettings.setDuration(duration)
  }

  function choosePressResponse(index: number) {
    const answer = pressAnswers.value[index]
    if (liveMatch.pressResolved || !answer) return
    selectedPressIndex.value = index
    void liveMatch.resolvePress(answer.moraleDelta, answer.boardConfidenceDelta)
    pressFeedbackMessage.value = answer.impact
  }

  function delegatePressToAssistant() {
    if (liveMatch.pressResolved) return
    liveMatch.delegatePress()
    pressFeedbackMessage.value = t('match.pressDelegateFeedback')
  }

  function leaveReplay(): void {
    void router.push({ name: 'inbox' })
  }

  function goToPlayer(playerId: string): void {
    router.push({ name: 'player', params: { id: playerId } })
  }

  function finishNarration() {
    if (eventTimer) clearInterval(eventTimer)
    matchFinished.value = true
    displayedEvents.value = allEvents.value.filter((e) => e.type !== 'tactic_highlight')
    currentMinute.value = lastMinute.value
    if (match.value?.result) {
      currentHomeGoals.value = match.value.result.homeGoals
      currentAwayGoals.value = match.value.result.awayGoals
    }
    if (match.value?.stats) {
      replayStats.value = { ...match.value.stats }
    }
  }

  function skipToSummary() {
    if (isLiveMatch.value) {
      liveMatch.finishImmediately()
      matchFinished.value = true
      currentMinute.value = lastMinute.value
      displayedEvents.value = liveMatch.events.filter((e) => e.type !== 'tactic_highlight')
      currentHomeGoals.value = liveMatch.score.homeGoals
      currentAwayGoals.value = liveMatch.score.awayGoals
    } else {
      finishNarration()
    }
  }

  function updateProportionalStats(minute: number) {
    const fs = match.value?.stats
    if (!fs) return
    const f = Math.min(minute / lastMinute.value, 1)
    replayStats.value = statsAtShare(fs, f)
  }

  function startNarration() {
    if (eventTimer !== undefined) clearInterval(eventTimer)
    eventTimer = window.setInterval(() => {
      currentMinute.value++
      const minEvents = allEvents.value.filter(
        (e) => e.minute === currentMinute.value && e.type !== 'tactic_highlight',
      )
      if (minEvents.length > 0) {
        displayedEvents.value.push(...minEvents)
        minEvents.forEach((e) => {
          if (e.type === 'goal') {
            if (e.clubId === match.value?.homeClubId) currentHomeGoals.value++
            else currentAwayGoals.value++
          }
        })
      }
      updateProportionalStats(currentMinute.value)
      if (currentMinute.value >= lastMinute.value) finishNarration()
    }, matchSettings.minuteInterval)
  }

  async function loadMatch() {
    try {
      const matchId = route.params.id as string
      if (!matchId) return
      const m = await matchesRepo.getWithDetails(matchId)
      if (!m) {
        matchError.value = t('match.notFound')
        return
      }
      match.value = m

      const [hClub, aClub, hPlayers, aPlayers, matchCompetition] = await Promise.all([
        clubsRepo.getById(m.homeClubId),
        clubsRepo.getById(m.awayClubId),
        playersRepo.getByClubId(m.homeClubId),
        playersRepo.getByClubId(m.awayClubId),
        competitionsRepo.getById(m.competitionId),
      ])
      competition.value = matchCompetition
      homeClub.value = hClub ?? null
      awayClub.value = aClub ?? null
      const directory = new Map<string, Player>()
      for (const p of [...hPlayers, ...aPlayers]) directory.set(p.id, p)
      // Who played it and is no longer in these clubs
      const gone = (m.playerPerformances ?? []).filter(({ playerId }) => !directory.has(playerId))
      for (const p of await playersRepo.getByIds(gone.map(({ playerId }) => playerId))) {
        directory.set(p.id, p)
      }
      playerDirectory.value = directory

      if (m.status === 'live') {
        await liveMatch.startMatch(
          m,
          saveStore.currentSave?.playerClubId ?? '',
          saveStore.currentSave?.id ?? '',
        )
        isLiveMatch.value = true
        followLiveMatch()
        if (liveMatch.wantsResult) skipToSummary()
        else stopForManager()
      } else {
        if (m.events) allEvents.value = [...m.events].sort((a, b) => a.minute - b.minute)
        if (m.result) {
          currentHomeGoals.value = 0
          currentAwayGoals.value = 0
        }
        startNarration()
      }
    } catch (cause) {
      matchError.value = errorText(cause)
    } finally {
      loading.value = false
      liveMatch.isPreparing = false
    }
  }

  /** What happened so far, from the match being played. */
  function followLiveMatch() {
    currentMinute.value = liveMatch.minute
    allEvents.value = liveMatch.events
    displayedEvents.value = liveMatch.events.filter((event) => event.type !== 'tactic_highlight')
    currentHomeGoals.value = liveMatch.score.homeGoals
    currentAwayGoals.value = liveMatch.score.awayGoals
    matchFinished.value = liveMatch.finished
  }

  onBeforeRouteLeave((to) => {
    if (isLiveMatch.value && !matchFinished.value) {
      window.alert(t('match.alerts.inProgress'))
      return false
    }
    if (isLiveMatch.value && matchFinished.value && !liveMatch.pressResolved) {
      if (to.name === 'player' || to.name === 'club') return true
      window.alert(t('match.alerts.pressRequired'))
      return false
    }
    return true
  })

  watch(
    () => liveMatch.events,
    () => {
      if (isLiveMatch.value) followLiveMatch()
    },
  )
  /** The match waits for the manager in the breaks and when someone of his is hurt. */
  function stopForManager() {
    if (hurtPlayerId.value) openTactics(hurtPlayerId.value)
    else if (isBreak.value) openTactics()
  }
  watch(currentMinute, () => {
    if (!loading.value) stopForManager()
  })

  // The match takes the whole screen while it is played
  watch(
    () => !loading.value && Boolean(match.value) && !matchFinished.value,
    (isPlaying) => {
      liveMatch.isOnScreen = isPlaying
    },
  )

  watch(
    () => matchSettings.minuteInterval,
    () => {
      if (!isLiveMatch.value && eventTimer !== undefined && !matchFinished.value) {
        startNarration()
      }
    },
  )

  onUnmounted(() => {
    if (eventTimer) clearInterval(eventTimer)
    liveMatch.isOnScreen = false
  })

  return {
    loading,
    homeClub,
    awayClub,
    teams,
    isTacticsOpen,
    tacticsError,
    tacticsPlayerId,
    canChangeTeam,
    breakLabel,
    openTactics,
    closeTactics,
    confirmTactics,
    match,
    matchError,
    isLiveMatch,
    playerDirectory,
    allEvents,
    displayedEvents,
    matchFinished,
    shootout,
    shootoutRevealed,
    decisionLines,
    currentHomeGoals,
    currentAwayGoals,
    liveMatch,
    matchSettings,
    selectedPressIndex,
    pressFeedbackMessage,
    homeClubName,
    awayClubName,
    currentMinuteFormatted,
    currentPeriodLabel,
    homeGoalEvents,
    awayGoalEvents,
    latestEventText,
    tacticalAdviceText,
    verticalStatsList,
    playerOfTheMatch,
    pressQuestionText,
    pressAnswers,
    matchSuspendedPlayers,
    matchInjuredPlayers,
    playerName,
    getClubName,
    teamNameForPlayer,
    describeEvent,
    toggleSimPlayback,
    setSimSpeed,
    choosePressResponse,
    delegatePressToAssistant,
    goToPlayer,
    leaveReplay,
    skipToSummary,
    loadMatch,
  }
}
