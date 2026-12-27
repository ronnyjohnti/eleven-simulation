import { describe, expect, it } from 'vitest'
import type { Player, PlayerDiscipline, PlayerMatchPerformance } from '@eleven/shared-types'
import { getDisciplineRules, getMatchSuspensions, getSuspension, isOneYellowFromBan } from '../src'
import { updateDiscipline } from '../src/competition/discipline'

const YELLOW = { yellowCards: 1, redCards: 0 }

/** Books a player once per round and lists the total yellows that led to a ban, with its length. */
function bansWhenBookedEveryRound(competitionId: string, rounds: number, firstRound = 1) {
  const rules = getDisciplineRules(competitionId)
  const bans: Array<[yellowCards: number, matches: number]> = []
  let record: PlayerDiscipline = { yellowCards: 0, suspensionMatchesRemaining: 0 }
  for (let i = 0; i < rounds; i++) {
    record = updateDiscipline(
      { ...record, suspensionMatchesRemaining: 0 },
      YELLOW,
      firstRound + i,
      rules,
    )
    if (record.suspensionMatchesRemaining > 0) {
      bans.push([record.yellowCards, record.suspensionMatchesRemaining])
    }
  }
  return bans
}

function player(discipline: Player['discipline']): Player {
  return { id: 'p1', clubId: 'home', discipline } as Player
}

describe('yellow card rules by competition', () => {
  it.each(['br-serie-a', 'br-serie-b', 'br-serie-a_s2027'])('%s bans every 3 yellows', (id) => {
    expect(bansWhenBookedEveryRound(id, 9)).toEqual([[3, 1], [6, 1], [9, 1]])
  })

  it.each(['esp-la-liga', 'ger-bundesliga', 'fra-ligue-1', 'arg-primera', 'unknown-league'])(
    '%s bans every 5 yellows',
    (id) => {
      expect(bansWhenBookedEveryRound(id, 14)).toEqual([[5, 1], [10, 1]])
    },
  )

  it('Serie A of Italy bans at 5, 10, 14, 17, 19 and then at every yellow', () => {
    expect(bansWhenBookedEveryRound('ita-serie-a', 21).map(([yellows]) => yellows)).toEqual([
      5, 10, 14, 17, 19, 20, 21,
    ])
  })

  it('Premier League bans grow and expire at rounds 19 and 32', () => {
    const id = 'eng-premier-league'
    expect(bansWhenBookedEveryRound(id, 20)).toEqual([[5, 1], [10, 2], [15, 3]])
    expect(bansWhenBookedEveryRound(id, 9, 16)).toEqual([])
    expect(bansWhenBookedEveryRound(id, 9, 15)).toEqual([[5, 1]])
  })

  it('Copa do Brasil clears yellows after phases 4 and 7 but keeps a ban already earned', () => {
    const rules = getDisciplineRules('br-copa')
    const two = { yellowCards: 2, suspensionMatchesRemaining: 0 }
    expect(updateDiscipline(two, undefined, 4, rules).yellowCards).toBe(0)
    expect(updateDiscipline(two, YELLOW, 7, rules)).toEqual({
      yellowCards: 0,
      suspensionMatchesRemaining: 1,
    })
    expect(updateDiscipline(two, undefined, 5, rules).yellowCards).toBe(2)
    // The quarter-final is over only after the second leg
    expect(updateDiscipline(two, undefined, 7, rules, false).yellowCards).toBe(2)
  })

  it('uses the rules set on the competition when there are any', () => {
    const discipline = { yellowCardBans: [{ yellowCards: 2, matches: 4 }] }
    const competition = { rules: { discipline } } as Parameters<typeof getDisciplineRules>[1]
    expect(getDisciplineRules('br-serie-a', competition)).toBe(discipline)
  })
})

describe('match cards', () => {
  const rules = getDisciplineRules('br-serie-a')
  const two = { yellowCards: 2, suspensionMatchesRemaining: 0 }

  it('serves one match and does not ban again without a new card', () => {
    const banned = updateDiscipline(two, YELLOW, 5, rules)
    expect(banned).toEqual({ yellowCards: 3, suspensionMatchesRemaining: 1 })
    expect(updateDiscipline(banned, undefined, 6, rules)).toEqual({
      yellowCards: 3,
      suspensionMatchesRemaining: 0,
    })
  })

  it('does not count the two yellows of a sending-off', () => {
    expect(updateDiscipline(two, { yellowCards: 2, redCards: 1 }, 5, rules)).toEqual({
      yellowCards: 2,
      suspensionMatchesRemaining: 1,
    })
  })

  it('adds both bans for the third yellow followed by a straight red', () => {
    expect(updateDiscipline(two, { yellowCards: 1, redCards: 1 }, 5, rules)).toEqual({
      yellowCards: 3,
      suspensionMatchesRemaining: 2,
    })
  })

  it('reads only the record of the competition being played', () => {
    const subject = player({ 'br-serie-a': two, 'br-copa': { ...two, suspensionMatchesRemaining: 1 } })
    const performance = { playerId: 'p1', ...YELLOW } as PlayerMatchPerformance
    const suspensionsIn = (competitionId: string) =>
      getMatchSuspensions({ competitionId, round: 5, events: [] }, [performance], [subject], rules)

    expect(suspensionsIn('br-serie-a')).toEqual([
      { playerId: 'p1', clubId: 'home', matches: 1, reason: 'yellow_cards' },
    ])
    expect(suspensionsIn('eng-premier-league')).toEqual([])
    expect(getSuspension(subject, 'br-serie-a')).toBe(0)
    expect(getSuspension(subject, 'br-copa')).toBe(1)
    expect(isOneYellowFromBan(subject, 'br-serie-a', 6, rules)).toBe(true)
    expect(isOneYellowFromBan(player({}), 'br-serie-a', 6, rules)).toBe(false)
  })
})
