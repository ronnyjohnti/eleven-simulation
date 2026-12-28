import type { CupDefinition, CupEntry, CupPhase, CupQualification } from '@eleven/shared-types'
import { cupStartDate, firstMatchDate, getCupStage, DEFAULT_SEASON } from '@eleven/simulation-engine'
import { toDayMonth } from './monthDay'

type Translate = (key: string, params?: Record<string, unknown>, plural?: number) => string

const DAY_MS = 24 * 60 * 60 * 1000

/** How a phase is played: its legs, or its groups and matchdays. */
export function phaseWay(t: Translate, phase: CupPhase): string {
  const { kind, weeks, groups = 1, regional, draw } = phase
  if (kind === 'groups') {
    return t('competitions.info.groupPhase', { groups, matchdays: weeks.length }, groups)
  }
  if (kind === 'swiss') return t('competitions.info.singleTable', { matchdays: weeks.length })
  const legs = [
    t(`competitions.info.${weeks.length === 2 ? 'twoLegs' : 'oneLeg'}`),
    ...(phase.extraTime ? [t('competitions.info.extraTime')] : []),
  ].join(', ')
  if (draw === 'seeded') return `${legs}, ${t('competitions.info.seededDraw')}`
  return regional ? `${legs}, ${t('competitions.info.regionalDraw')}` : legs
}

/** The name the game gives to a phase that has none. */
export function defaultPhaseName(t: Translate, phases: CupPhase[], number: number): string {
  const stage = getCupStage({ clubIds: [], rules: { cupPhases: phases } }, number)
  return t(`competitions.stages.${stage}`, { n: number })
}

export const phaseName = (t: Translate, phases: CupPhase[], number: number): string =>
  phases[number - 1]?.name || defaultPhaseName(t, phases, number)

function placesText(t: Translate, [first, last]: [number, number]): string {
  return first === last
    ? t('patchEditor.cups.summary.place', { first })
    : t('patchEditor.cups.summary.places', { first, last })
}

export function qualificationText(
  t: Translate,
  { places, best }: CupQualification,
  target: string,
): string {
  const who = placesText(t, places)
  return best
    ? t('patchEditor.cups.summary.bestTo', { count: best, places: who, phase: target })
    : t('patchEditor.cups.summary.to', { places: who, phase: target })
}

/** Who an entry brings to a phase, in one line. */
export function entryText(
  t: Translate,
  entry: CupEntry,
  names: { league: (id: string) => string; cup: (id: string) => string },
): string {
  const text = (key: string, params: Record<string, unknown>, count?: number) =>
    count === undefined
      ? t(`patchEditor.cups.summary.${key}`, params)
      : t(`patchEditor.cups.summary.${key}`, { ...params, count }, count)
  switch (entry.from) {
    case 'league': {
      const league = names.league(entry.leagueId)
      return entry.places
        ? text('leaguePlaces', { league, places: placesText(t, entry.places) })
        : text('league', { league })
    }
    case 'ranking':
      return text('ranking', {}, entry.clubs)
    case 'winners':
      return text('winners', {}, entry.clubs)
    case 'clubs':
      return text('clubs', {}, entry.clubIds.length)
    case 'cup':
      return text(entry.place === 'runnerUp' ? 'runnerUp' : 'champion', {
        cup: names.cup(entry.cupId),
      })
    case 'champions':
      return text('champions', { cup: names.cup(entry.cupId) }, entry.clubs)
    case 'cupPhase':
      return text('cupPhase', { cup: names.cup(entry.cupId), phase: entry.phase }, entry.clubs)
  }
}

/** Day (`DD/MM`) of a week of the cup in a career that starts on a date. */
export function cupWeekDay(
  cup: Pick<CupDefinition, 'season' | 'daysAfterLeague' | 'phases'>,
  careerStart: string,
  week: number,
): string {
  const start = new Date(careerStart)
  if (Number.isNaN(start.getTime()) || !Number.isFinite(week)) return ''
  const first = firstMatchDate(cup.season ?? DEFAULT_SEASON, start.getUTCFullYear(), start)
  const day = new Date(cupStartDate(first, cup).getTime() + week * 7 * DAY_MS)
  return Number.isNaN(day.getTime()) ? '' : toDayMonth(day.toISOString().slice(5, 10))
}
