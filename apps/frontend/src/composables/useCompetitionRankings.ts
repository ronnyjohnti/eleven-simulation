import { computed, type ComputedRef } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Club, Match, Player } from '@eleven/shared-types'
import type { RankingRow } from '@/components/competitions/RankingCard.vue'
import {
  clubCompetitionStats,
  playerCompetitionStats,
  type ClubCompetitionStats,
  type PlayerCompetitionStats,
} from '@/utils/competitionStats'

/** With fewer matches, one good day would top the ratings. */
const MIN_RATED_MATCHES = 2

export interface Ranking {
  id: string
  icon: string
  rows: RankingRow[]
}

interface RankingInput {
  matches: Match[]
  clubIds: string[]
  clubs: Record<string, Club>
  players: Map<string, Player>
}

export function useCompetitionRankings(input: () => RankingInput): {
  playerRankings: ComputedRef<Ranking[]>
  clubRankings: ComputedRef<Ranking[]>
} {
  const { t } = useI18n()

  const clubName = (id: string | null) => (id ? (input().clubs[id]?.name ?? id) : '—')
  const matchesText = (count: number) => t('competitions.stats.matches', { count }, count)

  const playerRankings = computed(() => {
    const stats = playerCompetitionStats(input().matches, input().players)
    const ranking = (
      id: string,
      icon: string,
      value: (row: PlayerCompetitionStats) => number,
      extra?: (row: PlayerCompetitionStats) => string,
      format: (value: number) => string | number = (number) => number,
    ): Ranking => ({
      id,
      icon,
      rows: stats
        .filter((row) => value(row) > 0)
        .sort((a, b) => value(b) - value(a) || a.appearances - b.appearances)
        .map((row) => ({
          id: row.playerId,
          name: row.name,
          clubId: row.clubId,
          isPlayer: true,
          detail: [clubName(row.clubId), matchesText(row.appearances), extra?.(row)]
            .filter(Boolean)
            .join(' • '),
          value: format(value(row)),
        })),
    })
    const average = (total: number, row: PlayerCompetitionStats) =>
      t('competitions.stats.perMatch', { value: (total / row.appearances).toFixed(1) })
    return [
      ranking('scorers', 'sports_soccer', (r) => r.goals, (r) => average(r.goals, r)),
      ranking('assists', 'assistant_navigation', (r) => r.assists, (r) => average(r.assists, r)),
      ranking(
        'ratings',
        'star',
        (r) => (r.appearances >= MIN_RATED_MATCHES ? r.rating : 0),
        undefined,
        (value) => value.toFixed(1),
      ),
      ranking('bookings', 'style', (r) => r.yellowCards + r.redCards, (r) =>
        t('competitions.stats.cardsDetail', { yellow: r.yellowCards, red: r.redCards }),
      ),
    ]
  })

  const clubRankings = computed(() => {
    const stats = clubCompetitionStats(input().matches, input().clubIds).filter((r) => r.played > 0)
    const ranking = (
      id: string,
      icon: string,
      value: (row: ClubCompetitionStats) => number,
      extra?: (row: ClubCompetitionStats) => string,
      lowestFirst = false,
    ): Ranking => ({
      id,
      icon,
      rows: [...stats]
        .sort((a, b) => (value(b) - value(a)) * (lowestFirst ? -1 : 1) || a.played - b.played)
        .map((row) => ({
          id: row.clubId,
          name: clubName(row.clubId),
          clubId: row.clubId,
          isPlayer: false,
          detail: [matchesText(row.played), extra?.(row)].filter(Boolean).join(' • '),
          value: value(row),
        })),
    })
    const average = (total: number, row: ClubCompetitionStats) =>
      t('competitions.stats.perMatch', { value: (total / row.played).toFixed(1) })
    return [
      ranking('attack', 'sports_soccer', (r) => r.goalsFor, (r) => average(r.goalsFor, r)),
      ranking(
        'defence',
        'shield',
        (r) => r.goalsAgainst,
        (r) => average(r.goalsAgainst, r),
        true,
      ),
      ranking('cleanSheets', 'verified', (r) => r.cleanSheets),
      ranking('clubCards', 'style', (r) => r.yellowCards + r.redCards, (r) =>
        t('competitions.stats.cardsDetail', { yellow: r.yellowCards, red: r.redCards }),
      ),
    ]
  })

  return { playerRankings, clubRankings }
}
