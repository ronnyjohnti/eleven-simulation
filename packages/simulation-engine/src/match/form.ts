import type { Player, PlayerMatchPerformance, PositionCode } from '@eleven/shared-types'
import { getMainPosition } from './strength'

type Role = 'defense' | 'midfield' | 'attack'

const ROLE: Record<PositionCode, Role> = {
  GK: 'defense',
  CB: 'defense',
  LB: 'defense',
  RB: 'defense',
  LWB: 'defense',
  RWB: 'defense',
  CDM: 'midfield',
  CM: 'midfield',
  LM: 'midfield',
  RM: 'midfield',
  CAM: 'midfield',
  LW: 'attack',
  RW: 'attack',
  CF: 'attack',
  ST: 'attack',
}

export interface MatchGoals {
  scored: number
  conceded: number
}

/** Points of rating between a normal day and one with twice the performance. */
const DAY_WEIGHT = 7

/** Goals and assists for everyone, and the goals conceded for those who are there to avoid them. */
export function calculateMatchRating(
  player: Player,
  performance: Pick<
    PlayerMatchPerformance,
    'goals' | 'assists' | 'yellowCards' | 'redCards'
  >,
  { scored, conceded }: MatchGoals,
  day = 1,
  /** How much of the match has been played: a good day and a clean sheet show little by little. */
  playedShare = 1,
  /** What `defendingBonus` says of his tackles, duels and saves. */
  defendingActions = 0,
): number {
  const defending =
    ROLE[getMainPosition(player)] !== 'defense'
      ? 0
      : conceded === 0
        ? 0.5 * playedShare
        : -0.2 * Math.min(3, conceded - 1)
  const rating =
    6 +
    (day - 1) * DAY_WEIGHT * playedShare +
    Math.sign(scored - conceded) * 0.2 +
    defending +
    defendingActions +
    performance.goals * 0.8 +
    (performance.assists ?? 0) * 0.4 -
    performance.yellowCards * 0.4 -
    performance.redCards * 2
  return Math.max(4, Math.min(10, rating))
}

/** How many matches of the club the form looks back at. */
export const FORM_MATCHES = 10

/** Average rating of who plays in each role, which counts as neither good nor bad form. */
const USUAL_RATING: Record<Role, number> = { defense: 6, midfield: 6.05, attack: 6.25 }

export const usualRating = (player: Player): number => USUAL_RATING[ROLE[getMainPosition(player)]]

const VALUE_OF_ALWAYS_PLAYING = 0.1
const VALUE_OF_NEVER_PLAYING = -0.25
/** Change in value for each whole point of rating above or below the usual. */
const VALUE_PER_RATING_POINT = 0.5
const MAX_RATING_EFFECT = 0.25

export interface PlayerForm {
  /** Matches of the club looked at, up to `FORM_MATCHES`. */
  matches: number
  played: number
  averageRating: number | null
  /** What the recent matches multiply the market value by. */
  valueFactor: number
}

export function addRecentMatch(player: Player, rating: number | null): (number | null)[] {
  return [...(player.recentMatches ?? []), rating].slice(-FORM_MATCHES)
}

/** How far the recent ratings are from the usual of the role; 0 for who has not played. */
export function ratingAboveUsual(player: Player): number {
  const ratings = (player.recentMatches ?? []).filter((rating) => rating !== null)
  if (ratings.length === 0) return 0
  const average = ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length
  return average - usualRating(player)
}

/** Few matches weigh little, so the value moves gradually from the start of a career. */
export function getPlayerForm(player: Player): PlayerForm {
  const recent = player.recentMatches ?? []
  const ratings = recent.filter((rating) => rating !== null)
  if (recent.length === 0) return { matches: 0, played: 0, averageRating: null, valueFactor: 1 }

  const playedShare = ratings.length / recent.length
  const averageRating =
    ratings.length > 0 ? ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length : null
  const frequencyEffect =
    VALUE_OF_NEVER_PLAYING + playedShare * (VALUE_OF_ALWAYS_PLAYING - VALUE_OF_NEVER_PLAYING)
  const ratingEffect =
    Math.max(
      -MAX_RATING_EFFECT,
      Math.min(MAX_RATING_EFFECT, ratingAboveUsual(player) * VALUE_PER_RATING_POINT),
    )
  const confidence = recent.length / FORM_MATCHES
  return {
    matches: recent.length,
    played: ratings.length,
    averageRating,
    valueFactor: 1 + confidence * (frequencyEffect + playedShare * ratingEffect),
  }
}
