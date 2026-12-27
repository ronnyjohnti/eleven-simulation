import { describe, expect, it } from 'vitest'
import type { Competition } from '@eleven/shared-types'
import { progressCup } from '../src/competition/cupProgress'
import { advanceCupRound, generateCupDraw, resolveKnockoutWinner } from '../src/competition/cup'

describe('cup knockout engine', () => {
  it('resolves drawn matches with a deterministic penalty shootout', () => {
    const resA = resolveKnockoutWinner({ homeGoals: 1, awayGoals: 1 }, 42)
    const resB = resolveKnockoutWinner({ homeGoals: 1, awayGoals: 1 }, 42)
    expect(resA).toEqual(resB)
    expect(resA.penalties).toBeDefined()
    expect(resA.penalties!.home).not.toBe(resA.penalties!.away)
  })

  it('generates preliminary round for non-power-of-2 club counts and advances to champion', () => {
    const clubs = Array.from({ length: 40 }, (_, i) => `club_${i + 1}`)
    const startDate = new Date('2025-02-05T19:00:00.000Z')
    const draw1 = generateCupDraw(clubs, startDate, 1234, 1, 'br-copa')

    // 40 clubs -> 32 prevPowerOf2, 8 excess -> 16 teams play 8 matches in Round 1, 24 get byes
    expect(draw1.matches).toHaveLength(8)

    const comp: Competition = {
      id: 'br-copa',
      name: 'Copa do Brasil',
      type: 'cup',
      gender: 'male',
      country: 'BRA',
      seasonId: '2025',
      clubIds: clubs,
      rounds: [draw1.round],
      rules: {
        teamCount: clubs.length,
        foreignPlayerLimit: 7,
        transferWindows: [],
        promotionSpots: 0,
        relegationSpots: 0,
        pointsForWin: 3,
      },
    }

    let allMatches = draw1.matches.map((m) => ({
      ...m,
      status: 'simulated' as const,
      result: { homeGoals: 1, awayGoals: 1 },
    }))

    // Round 2 should be Round of 32 (16 matches)
    const adv2 = advanceCupRound(comp, allMatches, new Date('2025-03-05T19:00:00.000Z'), 1234)
    expect(adv2.ready).toBe(true)
    expect(adv2.finished).toBe(false)
    expect(adv2.newMatches).toHaveLength(16)

    // Simulate through Round of 32, 16, QF, SF, Final
    let currentComp = { ...comp, rounds: [...comp.rounds, adv2.round!] }
    allMatches = [
      ...allMatches,
      ...adv2.newMatches!.map((m) => ({
        ...m,
        status: 'simulated' as const,
        result: { homeGoals: 2, awayGoals: 1 },
      })),
    ]

    for (const expectedMatches of [8, 4, 2, 1]) {
      const adv = advanceCupRound(currentComp, allMatches, new Date('2025-04-01T19:00:00.000Z'), 1234)
      expect(adv.ready).toBe(true)
      expect(adv.finished).toBe(false)
      expect(adv.newMatches).toHaveLength(expectedMatches)
      currentComp = { ...currentComp, rounds: [...currentComp.rounds, adv.round!] }
      allMatches = [
        ...allMatches,
        ...adv.newMatches!.map((m) => ({
          ...m,
          status: 'simulated' as const,
          result: { homeGoals: 2, awayGoals: 0 },
        })),
      ]
    }

    const finalAdv = advanceCupRound(currentComp, allMatches, new Date('2025-08-01T19:00:00.000Z'), 1234)
    expect(finalAdv.ready).toBe(true)
    expect(finalAdv.finished).toBe(true)
    expect(finalAdv.championId).toBeTruthy()
  })

  it('draws the next round away from the league day', () => {
    const clubIds = ['a', 'b', 'c', 'd']
    const draw = generateCupDraw(clubIds, new Date('2025-01-04T00:00:00.000Z'), 7)
    const played = draw.matches.map((match) => ({
      ...match,
      status: 'simulated' as const,
      result: { homeGoals: 1, awayGoals: 0 },
    }))
    const leagueDay = '2025-01-08T00:00:00.000Z'
    const progress = progressCup({
      saveId: 'save',
      playerClubId: 'a',
      date: leagueDay,
      cup: { id: 'br-copa', name: 'Copa', type: 'cup', clubIds, rounds: [draw.round] } as Competition,
      matches: played,
      clubs: [],
    })
    const nextDate = new Date(progress!.newMatches[0]!.date)
    expect(nextDate.getUTCDay()).not.toBe(new Date(leagueDay).getUTCDay())
  })
})
