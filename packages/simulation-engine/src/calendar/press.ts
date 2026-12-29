import type {
  Club,
  Competition,
  InboxMessage,
  LocalizedEntity,
  Match,
  Player,
} from '@eleven/shared-types'
import { clubRef, localized } from '../utils/localized'
import { SeededRandom } from '../utils/rng'
import { isFriendly } from './friendlies'
import { involvesClub, matchClubIds, scheduledClubMatchesBefore } from './userMatch'

/** Subjects that any week allows. */
const GENERAL_TOPICS = ['ambition', 'youth', 'fans', 'rotation', 'style'] as const
/** Subjects that only make sense in a certain moment of the club. */
type MomentTopic =
  | 'opponent'
  | 'winning'
  | 'losing'
  | 'titleRace'
  | 'relegation'
  | 'injuries'
  | 'transfers'

export type PressTopic = (typeof GENERAL_TOPICS)[number] | MomentTopic

/** What each kind of answer does to the squad and to the board, which likes no boasting. */
const ANSWERS = [
  { id: 'bold', moraleDelta: 4, boardConfidenceDelta: -1 },
  { id: 'calm', moraleDelta: 2, boardConfidenceDelta: 1 },
  { id: 'evasive', moraleDelta: 0, boardConfidenceDelta: 0 },
] as const

const STREAK_MATCHES = 3
const INJURIES_THAT_WORRY = 3
/** Before this many rounds the table still says nothing. */
const ROUNDS_BEFORE_TABLE_TALK = 6
const TABLE_ZONE = 4

export interface PressContext {
  moments: MomentTopic[]
  opponent: LocalizedEntity | ''
  recentTopics: string[]
}

export const EMPTY_PRESS_CONTEXT: PressContext = { moments: [], opponent: '', recentTopics: [] }

export function getPressContext(input: {
  clubId: string
  matches: Match[]
  competitions: Competition[]
  clubs: Club[]
  squad: Player[]
  date: string
  hasOffers: boolean
  recentTopics: string[]
}): PressContext {
  const { clubId, matches, squad } = input
  const moments: MomentTopic[] = []

  const nextMatch = scheduledClubMatchesBefore(matches, clubId, '9999-12-31')[0]
  const opponentId = nextMatch
    ? Object.values(matchClubIds(nextMatch)).find((id) => id !== clubId)
    : undefined
  const opponentClub = input.clubs.find((club) => club.id === opponentId)
  const opponent = opponentClub ? clubRef(opponentClub) : ''
  if (opponent) moments.push('opponent')

  const lastResults = matches
    .filter((match) => !isFriendly(match) && match.status === 'simulated' && match.result && involvesClub(match, clubId))
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
    .slice(0, STREAK_MATCHES)
    .map(({ result, ...match }) => {
      const difference = result!.homeGoals - result!.awayGoals
      return Math.sign(match.homeClubId === clubId ? difference : -difference)
    })
  if (lastResults.length === STREAK_MATCHES) {
    if (lastResults.every((result) => result > 0)) moments.push('winning')
    if (lastResults.every((result) => result < 0)) moments.push('losing')
  }

  const league = input.competitions
    .filter((item) => item.type === 'league' && item.clubIds.includes(clubId))
    .sort((a, b) => b.seasonId.localeCompare(a.seasonId))[0]
  const standings = league?.standings ?? []
  const index = standings.findIndex((row) => row.clubId === clubId)
  if (index >= 0 && standings[index]!.played >= ROUNDS_BEFORE_TABLE_TALK) {
    if (index < TABLE_ZONE) moments.push('titleRace')
    if (index >= standings.length - TABLE_ZONE) moments.push('relegation')
  }

  if (squad.filter((player) => player.injuryMatchesRemaining).length >= INJURIES_THAT_WORRY) {
    moments.push('injuries')
  }
  if (input.hasOffers) moments.push('transfers')

  return { moments, opponent, recentTopics: input.recentTopics }
}

export function createPressConference(
  clubId: string,
  date: string,
  seed: number,
  context: PressContext,
): InboxMessage {
  const isNew = (topic: PressTopic) => !context.recentTopics.includes(topic)
  // The moment of the club comes twice as often as the subjects of any week
  const topics: PressTopic[] = [...GENERAL_TOPICS, ...context.moments, ...context.moments]
  const fresh = topics.filter(isNew)
  const pool = fresh.length > 0 ? fresh : topics
  const topic = pool[new SeededRandom(seed).nextInt(0, pool.length - 1)]!
  const key = `news.press.topics.${topic}`
  const params = { opponent: context.opponent }

  return {
    id: `press_${date.slice(0, 10)}`,
    clubId,
    date,
    category: 'press',
    text: {
      title: localized(`${key}.title`, params),
      subtitle: localized('news.press.subtitle'),
      body: localized(`${key}.body`, params),
    },
    read: false,
    options: ANSWERS.map(({ id, moraleDelta, boardConfidenceDelta }, index) => ({
      id: `opt_${index + 1}`,
      text: {
        label: localized(`${key}.${id}`, params),
        response: localized(`news.press.responses.${id}`, { morale: moraleDelta }),
      },
      moraleDelta,
      boardConfidenceDelta,
    })),
  }
}

/** Subject of a press conference already in the inbox. */
export function pressTopicOf(message: InboxMessage): string | undefined {
  return /^news\.press\.topics\.(\w+)\.title$/.exec(message.text?.title.key ?? '')?.[1]
}
