import { describe, expect, it } from 'vitest'
import type { MatchEvent } from '@eleven/shared-types'
import { postMatchPress } from './pressConference'

const DAY = 24 * 3600 * 1000
const matchOn = (week: number, events: MatchEvent[] = []) => ({
  date: new Date(Date.UTC(2026, 2, 1) + week * 7 * DAY).toISOString(),
  homeClubId: 'mine',
  events,
})
const press = (homeGoals: number, awayGoals: number, week = 0) =>
  postMatchPress(matchOn(week), { homeGoals, awayGoals }, 'mine')

describe('press conference after the match', () => {
  it('follows the result', () => {
    expect(press(2, 1).questionKey).toContain('press.win')
    expect(press(0, 1).questionKey).toContain('press.loss')
    expect(press(1, 1).questionKey).toContain('press.draw')
  })

  it('changes the question and the answers from one week to the next', () => {
    expect(press(2, 1, 1).questionKey).not.toBe(press(2, 1, 0).questionKey)
    expect(press(2, 1, 1).answers).not.toEqual(press(2, 1, 0).answers)
  })

  it('only asks about what happened', () => {
    const questions = (home: number, away: number) =>
      Array.from({ length: 12 }, (_, week) => press(home, away, week).questionKey).join()
    expect(questions(4, 0)).toContain('wide')
    expect(questions(4, 0)).not.toContain('narrow')
    expect(questions(2, 1)).not.toContain('cleanSheet')
  })
})
