import { describe, expect, it } from 'vitest'
import { EMPTY_PRESS_CONTEXT, createPressConference, pressTopicOf } from '../src/calendar/press'

const DATE = '2026-03-01T00:00:00.000Z'

describe('press conference before the match', () => {
  it('does not repeat the recent subjects', () => {
    let recentTopics: string[] = []
    for (let seed = 1; seed <= 30; seed++) {
      const message = createPressConference('club', DATE, seed, {
        ...EMPTY_PRESS_CONTEXT,
        recentTopics,
      })
      const topic = pressTopicOf(message)!
      expect(recentTopics).not.toContain(topic)
      recentTopics = [topic, ...recentTopics].slice(0, 4)
    }
  })

  it('asks about the moment of the club', () => {
    const topics = Array.from({ length: 30 }, (_, seed) =>
      pressTopicOf(
        createPressConference('club', DATE, seed, {
          ...EMPTY_PRESS_CONTEXT,
          moments: ['losing'],
        }),
      ),
    )
    expect(topics).toContain('losing')
    expect(topics).not.toContain('winning')
  })
})
