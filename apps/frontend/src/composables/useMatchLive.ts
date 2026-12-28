import { computed, onUnmounted, ref, watch } from 'vue'
import { onBeforeRouteLeave, useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type {
  Competition,
  Club,
  Formation,
  Match,
  MatchEvent,
  MatchStats,
  Player,
  PlayerMatchPerformance,
  PositionCode,
} from '@eleven/shared-types'
import {
  DEFAULT_FORMATION,
  getDisciplineRules,
  getMatchSuspensions,
  projectSubstitutionImpact,
} from '@eleven/simulation-engine'
import competitionsRepo from '@/db/repositories/competitionsRepo'
import matchesRepo from '@/db/repositories/matchesRepo'
import clubsRepo from '@/db/repositories/clubsRepo'
import playersRepo from '@/db/repositories/playersRepo'
import { primaryPosition } from '@/utils/playerPositions'
import { useCupDecision } from '@/composables/useCupDecision'
import { useSaveStore } from '@/stores/useSaveStore'
import { useLiveMatchStore } from '@/stores/useLiveMatchStore'
import { useMatchSettingsStore, type MatchDuration } from '@/stores/useMatchSettingsStore'
import type { PitchPlayer } from '@/components/app/FootballPitch.vue'
import type { VerticalStatItem } from '@/components/match/MatchScoreboardHeader.vue'
import type { PitchStarterToken } from '@/components/match/MatchLivePitch.vue'
import {
  HORIZONTAL_PITCH_SLOTS,
  MATCH_FORMATIONS,
  MATCH_SPEED_OPTIONS,
  TACTICAL_PRESETS,
  VERTICAL_PITCH_SLOTS,
  calculatePerformanceRating,
  placeOnFormation,
  type TacticalPreset,
} from '@/utils/matchPitchSlots'
import { errorText } from '@/utils/gameText'
import { formatPoints } from '@/utils/formatters'
import { postMatchPress } from '@/utils/pressConference'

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
  const showSubDrawer = ref(false)
  const teamActionError = ref('')
  const selectedOutgoingId = ref('')
  const selectedIncomingId = ref('')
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
  const layerPassingLines = ref(true)
  const layerHeatMap = ref(false)
  const replayStats = ref<MatchStats>(createEmptyStats())
  const activePresetId = ref('')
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

  const managedTactics = computed(() => {
    const tactics = liveMatch.currentTactics || match.value?.tactics
    const clubId = saveStore.currentSave?.playerClubId
    if (!tactics || !clubId || !match.value) return null
    if (match.value.homeClubId === clubId) return tactics.home
    if (match.value.awayClubId === clubId) return tactics.away
    return tactics.home
  })

  const currentStats = computed(() => (isLiveMatch.value ? liveMatch.stats : replayStats.value))

  const currentMinuteFormatted = computed(
    () => `${String(currentMinute.value).padStart(2, '0')}:00`,
  )

  const currentPeriodLabel = computed(() => {
    if (matchFinished.value) return t('match.periods.finished')
    if (currentMinute.value <= 45) return t('match.periods.first')
    return t('match.periods.second')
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

  const activeTacticalStyleLabel = computed(() => {
    const style = managedTactics.value?.style
    if (style === 'offensive') return t('tactics.styles.offensive')
    if (style === 'defensive') return t('tactics.styles.defensive')
    return t('tactics.styles.balanced')
  })

  const remainingSubs = computed(() => {
    const used = allEvents.value.filter(
      (e) => e.type === 'substitution' && e.clubId === saveStore.currentSave?.playerClubId,
    ).length
    return Math.max(0, 5 - used)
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

  function getPlayerShirtNumber(playerId: string): number | string {
    return playerDirectory.value.get(playerId)?.shirtNumber ?? '—'
  }

  function getPlayerPosition(playerId: string): string {
    const player = playerDirectory.value.get(playerId)
    return player ? primaryPosition(player) : '—'
  }

  function getPlayerCondition(playerId: string): number {
    const current = matchPerformances.value.find((p) => p.playerId === playerId)?.fitness
    return Math.round(current ?? playerDirectory.value.get(playerId)?.fitness ?? 95)
  }

  function getPlayerYellowCards(playerId: string): number {
    return matchPerformances.value.find((p) => p.playerId === playerId)?.yellowCards || 0
  }

  function getPlayerGoals(playerId: string): number {
    return matchPerformances.value.find((p) => p.playerId === playerId)?.goals || 0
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

  function getPlayerLiveRating(playerId: string): number {
    const perf = matchPerformances.value.find((p) => p.playerId === playerId)
    return perf ? performanceRating(perf) : 7.0
  }

  const sentOffIds = computed(
    () => new Set(allEvents.value.filter((e) => e.type === 'red_card').map((e) => e.playerId)),
  )

  const managedLineupIds = computed(() =>
    (managedTactics.value?.lineup ?? []).flatMap((entry) =>
      entry.playerId && !sentOffIds.value.has(entry.playerId) ? [entry.playerId] : [],
    ),
  )

  const managedBenchIds = computed(() =>
    (managedTactics.value?.substitutes ?? []).map((item) =>
      typeof item === 'string' ? item : item.id,
    ),
  )

  const hasFatiguedOrCardedPlayer = computed(() =>
    managedLineupIds.value.some(
      (playerId) => getPlayerCondition(playerId) < 70 || getPlayerYellowCards(playerId) > 0,
    ),
  )

  const tacticalAdviceText = computed(() => {
    const tiredPlayerId = managedLineupIds.value.find((id) => getPlayerCondition(id) < 70)
    if (tiredPlayerId) {
      return t('match.advice.tired', {
        player: playerName(tiredPlayerId),
        condition: getPlayerCondition(tiredPlayerId),
      })
    }
    const bookedPlayerId = managedLineupIds.value.find((id) => getPlayerYellowCards(id) > 0)
    if (bookedPlayerId) {
      return t('match.advice.booked', { player: playerName(bookedPlayerId) })
    }
    if (
      currentAwayGoals.value > currentHomeGoals.value &&
      match.value?.homeClubId === saveStore.currentSave?.playerClubId
    ) {
      return t('match.advice.losing')
    }
    return t('match.advice.balanced')
  })

  const verticalStatsList = computed<VerticalStatItem[]>(() => {
    const s = currentStats.value
    const homeCorners = Math.round(s.homeShots * 0.45)
    const awayCorners = Math.round(s.awayShots * 0.45)
    const homeTackles = Math.max(
      0,
      Math.round(18 + (100 - s.homePossession) * 0.15 + s.homeFouls * 0.5),
    )
    const awayTackles = Math.max(
      0,
      Math.round(18 + (100 - s.awayPossession) * 0.15 + s.awayFouls * 0.5),
    )
    const homeCards = s.homeYellowCards + s.homeRedCards
    const awayCards = s.awayYellowCards + s.awayRedCards

    const calcBar = (h: number, a: number) => {
      const total = h + a
      if (total === 0) return { home: 50, away: 50 }
      return { home: Math.round((h / total) * 100), away: Math.round((a / total) * 100) }
    }

    const pShots = calcBar(s.homeShots, s.awayShots)
    const pTarget = calcBar(s.homeShotsOnTarget, s.awayShotsOnTarget)
    const pCorners = calcBar(homeCorners, awayCorners)
    const pFouls = calcBar(s.homeFouls, s.awayFouls)
    const pTackles = calcBar(homeTackles, awayTackles)
    const pCards = calcBar(homeCards, awayCards)
    const pxG = calcBar(s.homexG, s.awayxG)

    return [
      { key: 'shots', label: t('match.statLabels.shots'), homeDisplay: String(s.homeShots), awayDisplay: String(s.awayShots), barHomePct: pShots.home, barAwayPct: pShots.away },
      { key: 'shotsOnTarget', label: t('match.statLabels.shotsOnTarget'), homeDisplay: String(s.homeShotsOnTarget), awayDisplay: String(s.awayShotsOnTarget), barHomePct: pTarget.home, barAwayPct: pTarget.away },
      { key: 'corners', label: t('match.statLabels.corners'), homeDisplay: String(homeCorners), awayDisplay: String(awayCorners), barHomePct: pCorners.home, barAwayPct: pCorners.away },
      { key: 'fouls', label: t('match.statLabels.fouls'), homeDisplay: String(s.homeFouls), awayDisplay: String(s.awayFouls), barHomePct: pFouls.home, barAwayPct: pFouls.away },
      { key: 'possession', label: t('match.statLabels.possession'), homeDisplay: `${s.homePossession}%`, awayDisplay: `${s.awayPossession}%`, barHomePct: s.homePossession, barAwayPct: s.awayPossession },
      { key: 'tackles', label: t('match.statLabels.tackles'), homeDisplay: String(homeTackles), awayDisplay: String(awayTackles), barHomePct: pTackles.home, barAwayPct: pTackles.away },
      { key: 'cards', label: t('match.statLabels.cards'), homeDisplay: `${s.homeYellowCards}🟨${s.homeRedCards ? ' ' + s.homeRedCards + '🟥' : ''}`, awayDisplay: `${s.awayYellowCards}🟨${s.awayRedCards ? ' ' + s.awayRedCards + '🟥' : ''}`, barHomePct: pCards.home, barAwayPct: pCards.away },
      { key: 'xg', label: t('match.statLabels.xg'), homeDisplay: s.homexG.toFixed(2), awayDisplay: s.awayxG.toFixed(2), barHomePct: pxG.home, barAwayPct: pxG.away },
    ]
  })

  /** The other team in its own formation, on the opposite half. */
  const opponentTokens = computed(() => {
    const sides = liveMatch.currentTactics || match.value?.tactics
    const own = managedTactics.value
    if (!sides || !own) return []
    const tactics = sides.home === own ? sides.away : sides.home
    const formation = tactics.formation as Formation
    const slots = HORIZONTAL_PITCH_SLOTS[formation] ?? []
    const placement = placeOnFormation(tactics.lineup.map((entry) => entry.position), formation)
    return tactics.lineup.slice(0, slots.length).flatMap((entry, index) => {
      const point = slots[placement[index] ?? index]
      if (!entry.playerId || !point || sentOffIds.value.has(entry.playerId)) return []
      const number = playerDirectory.value.get(entry.playerId)?.shirtNumber || index + 1
      return { id: entry.playerId, number, x: 100 - point.x, y: 100 - point.y }
    })
  })

  const startersOnPitch = computed<PitchStarterToken[]>(() => {
    const formation = managedTactics.value?.formation || DEFAULT_FORMATION
    const slots = HORIZONTAL_PITCH_SLOTS[formation] ?? HORIZONTAL_PITCH_SLOTS['4-3-3'] ?? []
    const lineup = managedTactics.value?.lineup || []
    const placement = placeOnFormation(lineup.map((entry) => entry.position), formation)

    return lineup.slice(0, slots.length).flatMap((entry, index) => {
      if (!entry.playerId || sentOffIds.value.has(entry.playerId)) return []
      const point = slots[placement[index] ?? index] || { x: 50, y: 50 }
      const player = playerDirectory.value.get(entry.playerId)
      const rating = getPlayerLiveRating(entry.playerId)
      const condition = getPlayerCondition(entry.playerId)
      const yellowCards = getPlayerYellowCards(entry.playerId)
      const goals = getPlayerGoals(entry.playerId)

      return {
        id: entry.playerId,
        number: player?.shirtNumber || index + 1,
        name: player?.name.split(' ').pop() || player?.name || `J${index + 1}`,
        position: entry.position,
        x: point.x,
        y: point.y,
        rating,
        condition,
        yellowCards,
        goals,
        isWarning: condition < 70 || yellowCards > 0,
        isStar: rating >= 8.0,
      }
    })
  })

  const pitchPlayersVertical = computed<PitchPlayer[]>(() => {
    const formation = managedTactics.value?.formation || DEFAULT_FORMATION
    const slots = VERTICAL_PITCH_SLOTS[formation] ?? VERTICAL_PITCH_SLOTS['4-3-3'] ?? []
    const lineup = managedTactics.value?.lineup || []
    const placement = placeOnFormation(lineup.map((entry) => entry.position), formation)

    return lineup.slice(0, slots.length).flatMap((entry, index) => {
      if (!entry.playerId || sentOffIds.value.has(entry.playerId)) return []
      const point = slots[placement[index] ?? index] || { x: 50, y: 50 }
      const player = playerDirectory.value.get(entry.playerId)
      return {
        id: entry.playerId,
        slot: entry.slot ?? index,
        x: point.x,
        y: point.y,
        inicial: String(player?.shirtNumber || index + 1),
        label: playerName(entry.playerId),
        position: entry.position as PositionCode,
        fitness: player?.fitness ?? 95,
        isGK: entry.position === 'GK',
      }
    })
  })

  const substitutionImpact = computed(() => {
    if (!managedTactics.value || !selectedOutgoingId.value || !selectedIncomingId.value) return null
    const players = [...managedLineupIds.value, ...managedBenchIds.value].flatMap((id) => {
      const player = playerDirectory.value.get(id)
      return player ? [{ ...player, fitness: getPlayerCondition(id) }] : []
    })
    return projectSubstitutionImpact(
      managedTactics.value,
      players,
      selectedOutgoingId.value,
      selectedIncomingId.value,
    )
  })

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
  const userClubWon = computed(() => userGoalDifference.value > 0)
  const userClubLost = computed(() => userGoalDifference.value < 0)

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
    (press.value?.answers ?? []).map(({ key, moraleDelta }) => ({
      text: t(key),
      impact: t('match.press.impact', { value: formatPoints(moraleDelta, locale.value) }),
      moraleDelta,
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

  function getEventHeadline(e: MatchEvent): string {
    const pName = e.playerId ? playerName(e.playerId) : ''
    switch (e.type) {
      case 'goal':
        return pName ? `${t('match.postMatch.actionGoal')} — ${pName}` : t('match.postMatch.actionGoal')
      case 'yellow_card':
        return pName
          ? `${t('match.postMatch.actionYellowCard')} — ${pName}`
          : t('match.postMatch.actionYellowCard')
      case 'red_card':
        return pName
          ? `${t('match.postMatch.actionRedCard')} — ${pName}`
          : t('match.postMatch.actionRedCard')
      case 'substitution': {
        const inName = e.playerId ? playerName(e.playerId) : '—'
        const outName = e.relatedPlayerId ? playerName(e.relatedPlayerId) : '—'
        return `${t('match.postMatch.actionSub')}: ${outName} ➔ ${inName}`
      }
      case 'injury':
        return pName
          ? `${t('match.postMatch.actionInjury')} — ${pName}`
          : t('match.postMatch.actionInjury')
      default:
        return t('tactics.instructionsList.counter_attack')
    }
  }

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

  function openSubDrawer() {
    showSubDrawer.value = true
    teamActionError.value = ''
    if (isLiveMatch.value) liveMatch.pause()
  }

  function closeSubDrawer() {
    showSubDrawer.value = false
    selectedOutgoingId.value = ''
    selectedIncomingId.value = ''
    teamActionError.value = ''
    if (isLiveMatch.value && !matchFinished.value) liveMatch.resume()
  }

  function onPitchPlayerClick(playerId: string) {
    if (!isLiveMatch.value || !isManagedTeamInMatch.value) return
    selectedOutgoingId.value = playerId
    openSubDrawer()
  }

  function toggleSimPlayback() {
    if (!isLiveMatch.value || matchFinished.value) return
    if (liveMatch.isPaused) liveMatch.resume()
    else liveMatch.pause()
  }

  function setSimSpeed(duration: MatchDuration) {
    matchSettings.setDuration(duration)
  }

  async function onFormationChange(event: Event) {
    const form = (event.target as HTMLSelectElement).value as Formation
    await liveMatch.setTactics({ formation: form })
  }

  async function applyPreset(preset: TacticalPreset) {
    activePresetId.value = preset.id
    await liveMatch.setTactics({ style: preset.style, instructions: preset.instructions })
  }

  async function confirmSubstitution() {
    if (!selectedOutgoingId.value || !selectedIncomingId.value) return
    try {
      await liveMatch.substitute(selectedOutgoingId.value, selectedIncomingId.value)
      closeSubDrawer()
    } catch (cause) {
      teamActionError.value = errorText(cause)
    }
  }

  function choosePressResponse(index: number) {
    const answer = pressAnswers.value[index]
    if (liveMatch.pressResolved || !answer) return
    selectedPressIndex.value = index
    void liveMatch.resolvePress(answer.moraleDelta)
    pressFeedbackMessage.value = answer.impact
  }

  function delegatePressToAssistant() {
    if (liveMatch.pressResolved) return
    liveMatch.delegatePress()
    pressFeedbackMessage.value = t('match.pressDelegateFeedback')
  }

  function goToPlayer(playerId: string): void {
    router.push({ name: 'player', params: { id: playerId } })
  }

  function finishNarration() {
    if (eventTimer) clearInterval(eventTimer)
    matchFinished.value = true
    displayedEvents.value = allEvents.value.filter((e) => e.type !== 'tactic_highlight')
    currentMinute.value = 90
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
      currentMinute.value = 90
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
    const f = Math.min(minute / 90, 1)
    replayStats.value = {
      homePossession: fs.homePossession || 50,
      awayPossession: fs.awayPossession || 50,
      homeShots: Math.floor(fs.homeShots * f),
      awayShots: Math.floor(fs.awayShots * f),
      homeShotsOnTarget: Math.floor(fs.homeShotsOnTarget * f),
      awayShotsOnTarget: Math.floor(fs.awayShotsOnTarget * f),
      homeFouls: Math.floor(fs.homeFouls * f),
      awayFouls: Math.floor(fs.awayFouls * f),
      homeYellowCards: Math.floor(fs.homeYellowCards * f),
      awayYellowCards: Math.floor(fs.awayYellowCards * f),
      homeRedCards: Math.floor(fs.homeRedCards * f),
      awayRedCards: Math.floor(fs.awayRedCards * f),
      homexG: fs.homexG * f,
      awayxG: fs.awayxG * f,
    }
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
      if (currentMinute.value >= 90) finishNarration()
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
        currentMinute.value = liveMatch.minute
        allEvents.value = liveMatch.events
        displayedEvents.value = liveMatch.events.filter((event) => event.type !== 'tactic_highlight')
        currentHomeGoals.value = liveMatch.score.homeGoals
        currentAwayGoals.value = liveMatch.score.awayGoals
        matchFinished.value = liveMatch.finished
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
    () => liveMatch.minute,
    (minute) => {
      if (!isLiveMatch.value) return
      currentMinute.value = minute
      allEvents.value = liveMatch.events
      displayedEvents.value = liveMatch.events.filter((event) => event.type !== 'tactic_highlight')
      currentHomeGoals.value = liveMatch.score.homeGoals
      currentAwayGoals.value = liveMatch.score.awayGoals
      matchFinished.value = liveMatch.finished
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
  })

  return {
    loading,
    match,
    matchError,
    isLiveMatch,
    showSubDrawer,
    teamActionError,
    selectedOutgoingId,
    selectedIncomingId,
    playerDirectory,
    allEvents,
    displayedEvents,
    matchFinished,
    shootout,
    shootoutRevealed,
    decisionLines,
    currentHomeGoals,
    currentAwayGoals,
    currentMinute,
    layerPassingLines,
    layerHeatMap,
    liveMatch,
    matchSettings,
    speedOptions: MATCH_SPEED_OPTIONS,
    formations: MATCH_FORMATIONS,
    tacticalPresets: TACTICAL_PRESETS,
    opponentTokens,
    activePresetId,
    selectedPressIndex,
    pressFeedbackMessage,
    homeClubName,
    awayClubName,
    isManagedTeamInMatch,
    managedBenchIds,
    managedTactics,
    currentMinuteFormatted,
    currentPeriodLabel,
    homeGoalEvents,
    awayGoalEvents,
    latestEventText,
    activeTacticalStyleLabel,
    remainingSubs,
    hasFatiguedOrCardedPlayer,
    tacticalAdviceText,
    verticalStatsList,
    startersOnPitch,
    pitchPlayersVertical,
    substitutionImpact,
    playerOfTheMatch,
    userClubWon,
    userClubLost,
    pressQuestionText,
    pressAnswers,
    matchSuspendedPlayers,
    matchInjuredPlayers,
    playerName,
    getClubName,
    teamNameForPlayer,
    getPlayerShirtNumber,
    getPlayerPosition,
    getPlayerCondition,
    getEventHeadline,
    describeEvent,
    openSubDrawer,
    closeSubDrawer,
    onPitchPlayerClick,
    toggleSimPlayback,
    setSimSpeed,
    onFormationChange,
    applyPreset,
    confirmSubstitution,
    choosePressResponse,
    delegatePressToAssistant,
    goToPlayer,
    skipToSummary,
    loadMatch,
  }
}
