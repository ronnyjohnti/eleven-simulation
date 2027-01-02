import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  GOALKEEPER_ZONE_SLOT,
  type Formation,
  type Player,
  type PositionCode,
  type TacticalInstruction,
  type TacticalSetup,
  type TacticalStyle,
} from '@eleven/shared-types'
import { projectTacticsImpact, type ChangesLeft } from '@eleven/simulation-engine'
import type { PitchPlayer, PitchZone } from '@/components/app/FootballPitch.vue'
import type { MatchPlayerRow } from '@/composables/useMatchTeams'
import {
  changeFormation,
  createDraft,
  isSameDraft,
  placePlayer,
  setPosition,
  toTeamUpdate,
  undoSwap,
  type MatchDraft,
  type PlannedSwap,
} from '@/utils/matchDraft'
import type { TacticalPreset } from '@/utils/matchPitchSlots'
import { positionRank, primaryPosition } from '@/utils/playerPositions'
import { FIELD_ZONES, bestPositionAffinity, overallRating } from '@/utils/tacticsZones'

export interface MatchTacticsInput {
  tactics: TacticalSetup
  players: Map<string, Player>
  /** How the players of the team are now. */
  rows: MatchPlayerRow[]
  sentOffIds: Set<string>
  changesLeft: ChangesLeft
  playerName: (playerId: string) => string
}

/** The plan of the manager during the match: nothing reaches the pitch until he confirms it. */
export function useMatchTactics(input: MatchTacticsInput, initialPlayerId: string) {
  const { t } = useI18n()
  const { tactics, players, changesLeft, playerName } = input
  const sentOffEntries = tactics.lineup.filter(({ playerId }) =>
    input.sentOffIds.has(playerId ?? ''),
  )
  const initial = createDraft(tactics, input.sentOffIds)
  const starterIds = new Set(initial.lineup.map(({ playerId }) => playerId))
  const rowById = new Map(input.rows.map((row) => [row.id, row]))

  const draft = ref<MatchDraft>(initial)
  const selectedId = ref(starterIds.has(initialPlayerId) ? initialPlayerId : '')
  const message = ref('')

  /** What may still be planned, as if everything in the draft had been done. */
  const substitutionsLeft = computed(() => changesLeft.substitutions - draft.value.swaps.length)
  const usesStop = computed(() => draft.value.swaps.length > 0 && !changesLeft.isFree)
  const stopsLeft = computed(() => changesLeft.stops - (usesStop.value ? 1 : 0))
  const isChanged = computed(() => !isSameDraft(draft.value, initial))

  const entryOf = (playerId: string) =>
    draft.value.lineup.find((entry) => entry.playerId === playerId)
  const isOnPitch = (playerId: string) => entryOf(playerId) !== undefined
  const conditionOf = (playerId: string) =>
    rowById.get(playerId)?.condition ?? Math.round(players.get(playerId)?.fitness ?? 100)

  const pitchPlayers = computed<PitchPlayer[]>(() =>
    draft.value.lineup.map(({ playerId, position, slot }) => {
      const zone = FIELD_ZONES[slot]!
      const row = rowById.get(playerId)
      return {
        id: playerId,
        slot,
        x: zone.x,
        y: zone.y,
        inicial: '',
        label: playerName(playerId),
        position,
        isGK: position === 'GK',
        condition: conditionOf(playerId),
        rating: row?.rating ?? null,
        isBooked: (row?.yellowCards ?? 0) > 0,
        isArriving: !starterIds.has(playerId),
      }
    }),
  )

  const pitchZones = computed<PitchZone[]>(() =>
    FIELD_ZONES.map((zone) => {
      const entry = draft.value.lineup.find(({ slot }) => slot === zone.slot)
      const player = entry && players.get(entry.playerId)
      return {
        slot: zone.slot,
        x: zone.x,
        y: zone.y,
        position: entry?.position ?? zone.positions[0]!,
        selected: entry !== undefined && entry.playerId === selectedId.value,
        ...(player
          ? {
              playerId: player.id,
              playerName: playerName(player.id),
              playerRating: overallRating(player),
            }
          : {}),
        ...(zone.isGoalkeeper ? { isGoalkeeper: true } : {}),
      }
    }),
  )

  const selected = computed(() => {
    const player = players.get(selectedId.value)
    if (!player) return null
    const entry = entryOf(player.id)
    return {
      id: player.id,
      name: playerName(player.id),
      overall: overallRating(player),
      condition: conditionOf(player.id),
      rating: rowById.get(player.id)?.rating ?? null,
      position: entry?.position ?? primaryPosition(player),
      slot: entry?.slot,
      positions: entry
        ? (FIELD_ZONES[entry.slot]?.positions ?? []).map((code) => ({
            code,
            isKnown: bestPositionAffinity(player, [code]) > 0,
          }))
        : [],
    }
  })

  /** Who can still come on: first those who know the position of the selected player. */
  const bench = computed(() => {
    const wanted = selected.value?.slot !== undefined ? selected.value.position : undefined
    return tactics.substitutes
      .map((item) => players.get(typeof item === 'string' ? item : item.id))
      .filter((player): player is Player => player !== undefined && !isOnPitch(player.id))
      .map((player) => ({
        id: player.id,
        name: playerName(player.id),
        position: primaryPosition(player),
        otherPositions: player.positions
          .map(({ code }) => code)
          .filter((code) => code !== primaryPosition(player)),
        overall: overallRating(player),
        condition: conditionOf(player.id),
        isInjured: rowById.get(player.id)?.isInjured ?? false,
        affinity: wanted ? bestPositionAffinity(player, [wanted]) : 0,
      }))
      .sort(
        (a, b) =>
          b.affinity - a.affinity ||
          positionRank(a.position) - positionRank(b.position) ||
          b.overall - a.overall,
      )
  })

  const swaps = computed(() =>
    draft.value.swaps.map((swap) => ({
      swap,
      incoming: playerName(swap.incomingPlayerId),
      outgoing: playerName(swap.outgoingPlayerId),
    })),
  )

  const impact = computed(() => {
    if (!isChanged.value) return null
    const withCondition = [...players.values()].map((player) => ({
      ...player,
      fitness: conditionOf(player.id),
    }))
    return projectTacticsImpact(initial, draft.value, withCondition)
  })

  const problem = computed(() =>
    isChanged.value && !draft.value.lineup.some(({ slot }) => slot === GOALKEEPER_ZONE_SLOT)
      ? t('match.tacticsWindow.goalkeeperNeeded')
      : '',
  )

  /** The player goes to the zone, if the substitutions and the stops that are left allow it. */
  function place(playerId: string, slot: number): boolean {
    const next = placePlayer(draft.value, playerId, slot, players, starterIds)
    if (next === draft.value) {
      if (!isOnPitch(playerId)) message.value = t('match.tacticsWindow.dropOnPlayer')
      return false
    }
    if (next.swaps.length > draft.value.swaps.length) {
      if (!changesLeft.canStop) {
        message.value = t('match.tacticsWindow.noStops')
        return false
      }
      if (next.swaps.length > changesLeft.substitutions) {
        message.value = t('match.tacticsWindow.noSubstitutions')
        return false
      }
    }
    draft.value = next
    selectedId.value = ''
    message.value = ''
    return true
  }

  /** A second player chosen takes the place of the first one, or changes places with him. */
  function selectPlayer(playerId: string): void {
    message.value = ''
    const first = selectedId.value
    if (!first || first === playerId) {
      selectedId.value = first === playerId ? '' : playerId
      return
    }
    const target = entryOf(playerId)
    const own = entryOf(first)
    if (target) place(first, target.slot)
    else if (own) place(playerId, own.slot)
    else selectedId.value = playerId
  }

  function selectZone(slot: number): void {
    const isTaken = draft.value.lineup.some((entry) => entry.slot === slot)
    // The player in the zone is chosen by his own event
    if (!isTaken && selectedId.value) place(selectedId.value, slot)
  }

  function choosePosition(slot: number, position: PositionCode): void {
    draft.value = setPosition(draft.value, slot, position)
  }

  function setFormation(formation: Formation): void {
    draft.value = changeFormation(draft.value, formation, players, sentOffEntries)
    message.value = ''
  }

  function setStyle(style: TacticalStyle): void {
    draft.value = { ...draft.value, style }
  }

  function toggleInstruction(instruction: TacticalInstruction, isOn: boolean): void {
    const others = draft.value.instructions.filter((current) => current !== instruction)
    draft.value = { ...draft.value, instructions: isOn ? [...others, instruction] : others }
  }

  function applyPreset({ style, instructions }: TacticalPreset): void {
    draft.value = { ...draft.value, style, instructions: [...instructions] }
  }

  function undo(swap: PlannedSwap): void {
    draft.value = undoSwap(draft.value, swap)
    message.value = ''
  }

  function discard(): void {
    draft.value = initial
    selectedId.value = ''
    message.value = ''
  }

  return {
    draft,
    selected,
    selectedId,
    message,
    problem,
    substitutionsLeft,
    stopsLeft,
    isChanged,
    pitchPlayers,
    pitchZones,
    bench,
    swaps,
    impact,
    place,
    selectPlayer,
    selectZone,
    choosePosition,
    setFormation,
    setStyle,
    toggleInstruction,
    applyPreset,
    undo,
    discard,
    update: () => toTeamUpdate(draft.value),
  }
}
