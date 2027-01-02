import { computed, type Ref } from 'vue'
import type {
  Formation,
  Match,
  MatchEvent,
  Player,
  PlayerMatchPerformance,
  PositionCode,
  TacticalSetup,
} from '@eleven/shared-types'
import { useLiveMatchStore } from '@/stores/useLiveMatchStore'
import { useSaveStore } from '@/stores/useSaveStore'
import { defendingText } from '@/utils/defending'
import { activeZones, hasZones } from '@/utils/matchDraft'
import { HORIZONTAL_PITCH_SLOTS, placeOnFormation } from '@/utils/matchPitchSlots'
import { positionRank } from '@/utils/playerPositions'
import { FIELD_ZONES } from '@/utils/tacticsZones'

const LONGEST_NAME = 12
const TIRED_BELOW = 70
const STAR_FROM = 8

export interface MatchPlayerRow {
  id: string
  number: number | null
  name: string
  position: PositionCode
  rating: number | null
  /** His tackles, duels and other defensive actions, in words. */
  defending: string
  /** Physical condition; unknown in matches of the past. */
  condition: number | null
  goals: number
  yellowCards: number
  isSentOff: boolean
  isInjured: boolean
  cameOn: boolean
  /** Replaced or sent off. */
  hasLeft: boolean
}

export interface MatchToken extends MatchPlayerRow {
  shortName: string
  /** Across the pitch, from the goal the managed team attacks. */
  x: number
  y: number
  isWarning: boolean
  isStar: boolean
}

interface MatchTeamsInput {
  match: Ref<Match | null>
  isLiveMatch: Ref<boolean>
  displayedEvents: Ref<MatchEvent[]>
  playerDirectory: Ref<Map<string, Player>>
  performances: Ref<PlayerMatchPerformance[]>
  ratingOf: (performance: PlayerMatchPerformance) => number
  playerName: (playerId: string) => string
}

/** Zone of a vertical board, with the own goal at the bottom, on the horizontal pitch. */
const fromZone = ({ x, y }: { x: number; y: number }) => ({ x: 12.5 + y * 0.86, y: 100 - x })

function shortName(name: string): string {
  return name.length <= LONGEST_NAME ? name : (name.split(' ').pop() ?? name)
}

/** Both teams as they are at this moment of the match: who plays, how well and how tired. */
export function useMatchTeams({
  match,
  isLiveMatch,
  displayedEvents,
  playerDirectory,
  performances,
  ratingOf,
  playerName,
}: MatchTeamsInput) {
  const liveMatch = useLiveMatchStore()
  const saveStore = useSaveStore()

  const performanceById = computed(
    () => new Map(performances.value.map((performance) => [performance.playerId, performance])),
  )
  const sentOffIds = computed(
    () =>
      new Set(
        displayedEvents.value.flatMap(({ type, playerId }) =>
          type === 'red_card' && playerId ? [playerId] : [],
        ),
      ),
  )

  const isManagedAway = computed(
    () => match.value?.awayClubId === saveStore.currentSave?.playerClubId,
  )

  /** A match of the past keeps the lineup of the start, so its changes are made on the way. */
  function currentTactics(side: 'home' | 'away'): TacticalSetup | undefined {
    if (isLiveMatch.value) return liveMatch.currentTactics?.[side]
    const tactics = match.value?.tactics?.[side]
    if (!tactics) return undefined
    const lineup = tactics.lineup.map((entry) => ({ ...entry }))
    for (const { type, playerId, relatedPlayerId } of displayedEvents.value) {
      if (type !== 'substitution' || !playerId) continue
      const entry = lineup.find((starter) => starter.playerId === relatedPlayerId)
      if (entry) entry.playerId = playerId
    }
    return { ...tactics, lineup }
  }

  const homeTactics = computed(() => currentTactics('home'))
  const awayTactics = computed(() => currentTactics('away'))

  function describePlayer(
    playerId: string,
    position: string,
    substitution?: { cameOn?: boolean; hasLeft?: boolean },
  ): MatchPlayerRow {
    const performance = performanceById.value.get(playerId)
    const count = (type: MatchEvent['type']) =>
      displayedEvents.value.filter((event) => event.type === type && event.playerId === playerId)
        .length
    const isSentOff = sentOffIds.value.has(playerId)
    return {
      id: playerId,
      number: playerDirectory.value.get(playerId)?.shirtNumber ?? null,
      name: playerName(playerId),
      position: position as PositionCode,
      rating: performance && performance.minutesPlayed > 0 ? ratingOf(performance) : null,
      defending: defendingText(performance?.defending),
      condition: performance?.fitness === undefined ? null : Math.round(performance.fitness),
      goals: count('goal'),
      yellowCards: count('yellow_card'),
      isSentOff,
      isInjured: count('injury') > 0,
      cameOn: substitution?.cameOn ?? false,
      hasLeft: isSentOff || (substitution?.hasLeft ?? false),
    }
  }

  /** Who is playing, from the goal to the attack, and then who has already left. */
  function rowsOf(tactics: TacticalSetup | undefined, clubId: string | undefined) {
    if (!tactics) return []
    const changes = displayedEvents.value.filter(
      (event) => event.type === 'substitution' && event.clubId === clubId,
    )
    const cameOn = new Set(changes.map(({ playerId }) => playerId))
    const positions = new Map(
      tactics.lineup.map((entry) => [entry.playerId ?? '', entry.position]),
    )
    const playing = tactics.lineup
      .flatMap(({ playerId, position }) =>
        playerId ? [describePlayer(playerId, position, { cameOn: cameOn.has(playerId) })] : [],
      )
      .sort((a, b) => positionRank(a.position) - positionRank(b.position))
    // Whoever left had the place of who came on for them
    const left = [...changes].reverse().flatMap(({ playerId = '', relatedPlayerId }) => {
      if (!relatedPlayerId) return []
      const position = positions.get(playerId) ?? 'CM'
      positions.set(relatedPlayerId, position)
      return [describePlayer(relatedPlayerId, position, { hasLeft: true })]
    })
    return [
      ...playing.filter(({ hasLeft }) => !hasLeft),
      ...playing.filter(({ hasLeft }) => hasLeft),
      ...left,
    ]
  }

  const homeRows = computed(() => rowsOf(homeTactics.value, match.value?.homeClubId))
  const awayRows = computed(() => rowsOf(awayTactics.value, match.value?.awayClubId))
  const managedRows = computed(() => (isManagedAway.value ? awayRows.value : homeRows.value))
  const opponentRows = computed(() => (isManagedAway.value ? homeRows.value : awayRows.value))
  const managedTactics = computed(() =>
    isManagedAway.value ? awayTactics.value : homeTactics.value,
  )
  const opponentTactics = computed(() =>
    isManagedAway.value ? homeTactics.value : awayTactics.value,
  )

  function tokensOf(tactics: TacticalSetup | undefined, rows: MatchPlayerRow[]): MatchToken[] {
    if (!tactics) return []
    const formation = tactics.formation as Formation
    const active = tactics.lineup.filter(({ playerId }) => !sentOffIds.value.has(playerId ?? ''))
    const points = new Map<string, { x: number; y: number }>()
    if (hasZones(active)) {
      for (const { playerId, slot } of activeZones(tactics, sentOffIds.value)) {
        points.set(playerId, fromZone(FIELD_ZONES[slot]!))
      }
    } else {
      const slots = HORIZONTAL_PITCH_SLOTS[formation] ?? []
      const placement = placeOnFormation(
        tactics.lineup.map(({ position }) => position),
        formation,
      )
      tactics.lineup.forEach(({ playerId }, index) => {
        const point = slots[placement[index] ?? index]
        if (playerId && point) points.set(playerId, point)
      })
    }
    return rows.flatMap((row) => {
      const point = points.get(row.id)
      if (row.hasLeft || !point) return []
      return [
        {
          ...row,
          ...point,
          shortName: shortName(row.name),
          isWarning:
            row.isInjured ||
            row.yellowCards > 0 ||
            (row.condition !== null && row.condition < TIRED_BELOW),
          isStar: row.rating !== null && row.rating >= STAR_FROM,
        },
      ]
    })
  }

  const managedTokens = computed(() => tokensOf(managedTactics.value, managedRows.value))
  /** The other team on the opposite half. */
  const opponentTokens = computed(() =>
    tokensOf(opponentTactics.value, opponentRows.value).map((token) => ({
      ...token,
      x: 100 - token.x,
      y: 100 - token.y,
    })),
  )

  return {
    sentOffIds,
    isManagedAway,
    managedTactics,
    opponentTactics,
    managedRows,
    opponentRows,
    managedTokens,
    opponentTokens,
  }
}
