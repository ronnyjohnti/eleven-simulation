import { describe, expect, it } from 'vitest'
import { GOALKEEPER_ZONE_SLOT, type Player, type PositionCode } from '@eleven/shared-types'
import { buildTactics, createMatchSession } from '@eleven/simulation-engine'
import {
  changeFormation,
  createDraft,
  hasZones,
  isSameDraft,
  placePlayer,
  toTeamUpdate,
  undoSwap,
  type MatchDraft,
} from './matchDraft'
import { FIELD_ZONES } from './tacticsZones'

const POSITIONS: PositionCode[] = [
  'GK', 'GK', 'LB', 'LB', 'CB', 'CB', 'CB', 'RB', 'CDM', 'CM', 'CM', 'CM', 'LW', 'RW', 'ST', 'ST',
]
const squad = (clubId: string) =>
  POSITIONS.map((code, index) => ({
    id: `${clubId}${index}`,
    name: `${clubId} ${index}`,
    age: 25,
    positions: [{ code, familiarity: 100 }],
    attributes: {
      finishing: 70, passing: 70, defending: 70, speed: 70, physical: 70, technique: 70, reflexes: 70,
    },
    hidden: { consistency: 60, bigGamePerformance: 60, potential: 80 },
    morale: 80,
    fitness: 95,
    clubId,
    history: [],
  })) as unknown as Player[]

const players = new Map(squad('a').map((player) => [player.id, player]))
const tactics = buildTactics([...players.values()], '4-3-3')
const bench = tactics.substitutes.map((item) => (typeof item === 'string' ? item : item.id))
const start = (sentOff: string[] = []) => createDraft(tactics, new Set(sentOff))
const starterIds = new Set(start().lineup.map(({ playerId }) => playerId))
const place = (draft: MatchDraft, playerId: string, slot: number) =>
  placePlayer(draft, playerId, slot, players, starterIds)
const inPosition = (draft: MatchDraft, position: PositionCode) =>
  draft.lineup.find((entry) => entry.position === position)!

describe('match draft', () => {
  it('finds a zone for each player of a lineup chosen by the game', () => {
    const { lineup } = start()
    expect(hasZones(tactics.lineup)).toBe(false)
    expect(hasZones(lineup)).toBe(true)
    expect(inPosition(start(), 'GK').slot).toBe(GOALKEEPER_ZONE_SLOT)
    expect(lineup.map(({ position }) => position)).toEqual(
      tactics.lineup.map(({ position }) => position),
    )
  })

  it('plans a swap with the bench, and gives it up', () => {
    const before = start()
    const striker = inPosition(before, 'ST')
    const after = place(before, bench[0]!, striker.slot)
    expect(after.swaps).toEqual([
      { incomingPlayerId: bench[0], outgoingPlayerId: striker.playerId },
    ])
    expect(isSameDraft(before, after)).toBe(false)
    expect(isSameDraft(undoSwap(after, after.swaps[0]!), before)).toBe(true)
    // Another one from the bench in the same place is still a single change
    expect(place(after, bench[1]!, striker.slot).swaps).toEqual([
      { incomingPlayerId: bench[1], outgoingPlayerId: striker.playerId },
    ])
    // Who was leaving may come back in the place of another one
    const winger = inPosition(before, 'LW')
    expect(place(after, striker.playerId, winger.slot).swaps).toEqual([
      { incomingPlayerId: bench[0], outgoingPlayerId: winger.playerId },
    ])
  })

  it('moves and exchanges who is on the pitch without using a change', () => {
    const before = start()
    const striker = inPosition(before, 'ST')
    const winger = inPosition(before, 'LW')
    const exchanged = place(before, striker.playerId, winger.slot)
    expect(exchanged.swaps).toEqual([])
    expect(exchanged.lineup.find(({ playerId }) => playerId === winger.playerId)?.slot).toBe(
      striker.slot,
    )
    const free = FIELD_ZONES.find(({ slot }) => !before.lineup.some((e) => e.slot === slot))!.slot
    expect(place(before, striker.playerId, free).lineup).toHaveLength(11)
    expect(place(before, bench[0]!, free)).toBe(before)
  })

  it('changes the formation with a player less', () => {
    const striker = inPosition(start(), 'ST').playerId
    const sentOff = tactics.lineup.filter(({ playerId }) => playerId === striker)
    const draft = changeFormation(start([striker]), '4-4-2', players, sentOff)
    expect(draft.lineup).toHaveLength(10)
    expect(hasZones(draft.lineup)).toBe(true)
    expect(draft.lineup.some(({ playerId }) => playerId === striker)).toBe(false)
  })

  it('is what the match accepts', () => {
    const away = squad('b')
    const session = createMatchSession(
      { clubId: 'a', players: [...players.values()], tactics },
      { clubId: 'b', players: away, tactics: buildTactics(away) },
      11,
    )
    session.advanceMinute()
    let draft = changeFormation(start(), '3-5-2', players, [])
    draft = place(draft, bench[0]!, draft.lineup[3]!.slot)
    draft = place(draft, bench[1]!, draft.lineup[4]!.slot)
    session.changeTeam('a', toTeamUpdate({ ...draft, style: 'offensive' }))
    const now = session.tactics.home
    expect(now).toMatchObject({ formation: '3-5-2', style: 'offensive' })
    expect(isSameDraft(createDraft(now, new Set()), { ...draft, style: 'offensive' })).toBe(true)
    expect(session.changesLeft('a')).toMatchObject({ substitutions: 3, stops: 2 })
  })
})
