import type { Match, MatchResult } from '@eleven/shared-types'

export type PressOutcome = 'win' | 'loss' | 'draw'

export interface PressAnswer {
  /** Translation key of what the manager says. */
  key: string
  moraleDelta: number
  boardConfidenceDelta: number
}

export interface PostMatchPress {
  questionKey: string
  answers: PressAnswer[]
}

/** What pleases the squad does not always please the board. Each attitude has two ways of being said, so the same words do not come back every match. */
const ANSWER_VARIANTS = 2
const ATTITUDES: Record<PressOutcome, Array<Omit<PressAnswer, 'key'> & { id: string }>> = {
  win: [
    { id: 'tactical', moraleDelta: 2, boardConfidenceDelta: 1 },
    { id: 'effort', moraleDelta: 3, boardConfidenceDelta: 0 },
    { id: 'calm', moraleDelta: 1, boardConfidenceDelta: 2 },
  ],
  loss: [
    { id: 'responsibility', moraleDelta: 3, boardConfidenceDelta: -1 },
    { id: 'demanding', moraleDelta: -2, boardConfidenceDelta: 2 },
    { id: 'bounce', moraleDelta: 2, boardConfidenceDelta: 0 },
  ],
  draw: [
    { id: 'point', moraleDelta: 2, boardConfidenceDelta: -1 },
    { id: 'chances', moraleDelta: 1, boardConfidenceDelta: 0 },
    { id: 'demanding', moraleDelta: -1, boardConfidenceDelta: 2 },
  ],
}

const WIDE_MARGIN = 3
const MANY_GOALS = 4
const WEEK_MS = 7 * 24 * 3600 * 1000

function possibleQuestions(
  outcome: PressOutcome,
  scored: number,
  conceded: number,
  isHome: boolean,
  hadRedCard: boolean,
): string[] {
  const margin = Math.abs(scored - conceded)
  const when = (condition: boolean, id: string) => (condition ? [id] : [])
  const questions = {
    win: [
      'general',
      'next',
      ...when(margin >= WIDE_MARGIN, 'wide'),
      ...when(margin === 1, 'narrow'),
      ...when(conceded === 0, 'cleanSheet'),
      ...when(!isHome, 'away'),
    ],
    loss: [
      'general',
      'next',
      ...when(margin >= WIDE_MARGIN, 'wide'),
      ...when(margin === 1, 'narrow'),
      ...when(scored === 0, 'noGoals'),
      ...when(isHome, 'home'),
    ],
    draw: [
      'general',
      'next',
      ...when(scored === 0, 'noGoals'),
      ...when(scored + conceded >= MANY_GOALS, 'manyGoals'),
      ...when(isHome, 'home'),
      ...when(!isHome, 'away'),
    ],
  }[outcome].map((id) => `match.press.${outcome}.questions.${id}`)
  return [...questions, ...when(hadRedCard, 'match.press.redCard')]
}

/** The press conference of a finished match: it depends on the match and turns over every week. */
export function postMatchPress(
  match: Pick<Match, 'date' | 'homeClubId' | 'events'>,
  score: MatchResult,
  clubId: string,
): PostMatchPress {
  const isHome = match.homeClubId === clubId
  const scored = isHome ? score.homeGoals : score.awayGoals
  const conceded = isHome ? score.awayGoals : score.homeGoals
  const { penalties } = score
  // A shootout settles the mood, whatever the score of the match was
  const homeBalance = penalties
    ? penalties.home - penalties.away
    : score.homeGoals - score.awayGoals
  const balance = isHome ? homeBalance : -homeBalance
  const outcome: PressOutcome = balance > 0 ? 'win' : balance < 0 ? 'loss' : 'draw'
  const hadRedCard = (match.events ?? []).some(
    (event) => event.type === 'red_card' && event.clubId === clubId,
  )
  const questions = possibleQuestions(outcome, scored, conceded, isHome, hadRedCard)
  const week = Math.floor(Date.parse(match.date) / WEEK_MS)

  return {
    questionKey: questions[week % questions.length]!,
    answers: ATTITUDES[outcome].map(({ id, ...effects }, index) => ({
      key: `match.press.${outcome}.answers.${id}${((week + index) % ANSWER_VARIANTS) + 1}`,
      ...effects,
    })),
  }
}
