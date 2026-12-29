import { describe, expect, it } from 'vitest'
import type { Competition, Match } from '@eleven/shared-types'
import { describeCupDraw, LocalizedError, localized } from '../src/index'

const tie = (homeClubId: string, awayClubId: string) =>
  ({ homeClubId, awayClubId, date: '2026-02-01T00:00:00.000Z' }) as Match

const cup = { name: 'Copa', clubIds: ['a', 'b', 'c', 'd'] } as Competition

describe('localized texts', () => {
  it('keeps a translatable text and a developer message in the error', () => {
    const error = new LocalizedError(localized('errors.fewPlayers'), 'Not enough players')
    expect(error).toBeInstanceOf(Error)
    expect(error.message).toBe('Not enough players')
    expect(error.text).toEqual({ key: 'errors.fewPlayers' })
  })

  it('describes a cup draw with keys and the drawn ties', () => {
    const draw = describeCupDraw(
      { ...cup, rules: {} as never },
      1,
      [tie('a', 'b'), tie('c', 'd')],
      'd',
      (id) => `Club ${id}`,
    )
    expect(draw.cupTies).toEqual([
      { homeClubId: 'a', awayClubId: 'b' },
      { homeClubId: 'c', awayClubId: 'd' },
    ])
    expect(draw.text?.subtitle).toEqual({
      key: 'news.cupDraw.subtitleWithTie',
      params: { opponent: { entity: 'club', id: 'c', name: 'Club c' }, count: 2 },
    })
    expect(draw.text?.title?.params?.phase).toEqual({
      text: { key: 'competitions.stages.semiFinal', params: { n: 1 } },
    })
    expect(draw.text?.body?.key).toBe('news.cupPhaseDraw.bodyAway')
  })

  it('describes a draw without the club of the player', () => {
    const draw = describeCupDraw({ ...cup, rules: {} as never }, 2, [tie('a', 'b')], 'z', (id) => id)
    expect(draw.text?.body?.key).toBe('news.cupPhaseDraw.bodyWithoutTie')
  })
})
