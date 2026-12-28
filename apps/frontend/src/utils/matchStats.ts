import type { MatchStats } from '@eleven/shared-types'

export interface MatchStatRow {
  key: string
  label: string
  homeDisplay: string
  awayDisplay: string
  barHomePct: number
  barAwayPct: number
}

type Translate = (key: string) => string

const cards = (yellow: number, red: number) => `${yellow}🟨${red ? ` ${red}🟥` : ''}`

/** Passes and how many of them, in a hundred, reached a teammate. */
export function formatPasses(passes: number, completed: number): string {
  return passes > 0 ? `${passes} (${Math.round((completed / passes) * 100)}%)` : '0'
}

/** Rows of the board of a match. Matches of older versions have no corners, tackles or passes. */
export function describeMatchStats(s: MatchStats, t: Translate): MatchStatRow[] {
  const row = (
    key: string,
    home: number | undefined,
    away: number | undefined,
    homeDisplay = String(home),
    awayDisplay = String(away),
  ): MatchStatRow[] => {
    if (home === undefined || away === undefined) return []
    const total = home + away
    const share = (value: number) => (total === 0 ? 50 : Math.round((value / total) * 100))
    return [
      {
        key,
        label: t(`match.statLabels.${key}`),
        homeDisplay,
        awayDisplay,
        barHomePct: share(home),
        barAwayPct: share(away),
      },
    ]
  }
  return [
    ...row('shots', s.homeShots, s.awayShots),
    ...row('shotsOnTarget', s.homeShotsOnTarget, s.awayShotsOnTarget),
    ...row('xg', s.homexG, s.awayxG, s.homexG.toFixed(2), s.awayxG.toFixed(2)),
    ...row(
      'possession',
      s.homePossession,
      s.awayPossession,
      `${s.homePossession}%`,
      `${s.awayPossession}%`,
    ),
    ...row(
      'passes',
      s.homePasses,
      s.awayPasses,
      formatPasses(s.homePasses ?? 0, s.homePassesCompleted ?? 0),
      formatPasses(s.awayPasses ?? 0, s.awayPassesCompleted ?? 0),
    ),
    ...row('corners', s.homeCorners, s.awayCorners),
    ...row('tackles', s.homeTackles, s.awayTackles),
    ...row('fouls', s.homeFouls, s.awayFouls),
    ...row(
      'cards',
      s.homeYellowCards + s.homeRedCards,
      s.awayYellowCards + s.awayRedCards,
      cards(s.homeYellowCards, s.homeRedCards),
      cards(s.awayYellowCards, s.awayRedCards),
    ),
  ]
}

/** The stats of a replay when a share of the match has passed. */
export function statsAtShare(stats: MatchStats, share: number): MatchStats {
  const entries = Object.entries(stats).map(([key, value]) => {
    if (key.endsWith('Possession')) return [key, value || 50]
    return [key, key.endsWith('xG') ? value * share : Math.floor(value * share)]
  })
  return Object.fromEntries(entries) as MatchStats
}
