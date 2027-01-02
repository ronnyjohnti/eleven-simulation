import type {
  Club,
  Competition,
  InboxCategory,
  InboxMessage,
  LocalizedEntity,
  LocalizedParam,
  Player,
} from '@eleven/shared-types'
import { baseCompetitionId, clubRef, competitionRef, playerRef } from '@eleven/simulation-engine'
import type { RouteLocationRaw } from 'vue-router'
import { cupIdFromDraw, paramText, type EntityFinder } from './gameText'

export type InboxTone = 'primary' | 'secondary' | 'tertiary' | 'error'

/** Classes of the icon and of the label of each tone. */
export const TONE_CLASSES: Record<InboxTone, string> = {
  primary: 'bg-primary/15 text-primary',
  secondary: 'bg-secondary/15 text-secondary',
  tertiary: 'bg-tertiary-container/15 text-tertiary-container',
  error: 'bg-error/15 text-error',
}

/** The filters of the list, in the order they show. */
export const INBOX_CATEGORIES: { id: InboxCategory; dotClass: string }[] = [
  { id: 'transfer', dotClass: 'bg-secondary-container' },
  { id: 'match', dotClass: 'bg-primary' },
  { id: 'competition', dotClass: 'bg-tertiary-container' },
  { id: 'medical', dotClass: 'bg-error' },
  { id: 'finance', dotClass: 'bg-tertiary-container' },
  { id: 'board', dotClass: 'bg-error' },
  { id: 'press', dotClass: 'bg-secondary' },
  { id: 'locker_room', dotClass: 'bg-secondary' },
  { id: 'scout', dotClass: 'bg-tertiary' },
  { id: 'youth', dotClass: 'bg-primary' },
  { id: 'fifa', dotClass: 'bg-secondary' },
]

interface Look {
  icon: string
  tone: InboxTone
}

const LOOKS = {
  match: { icon: 'sports_soccer', tone: 'primary' },
  injury: { icon: 'healing', tone: 'error' },
  offer: { icon: 'request_quote', tone: 'secondary' },
  offerExpired: { icon: 'timer_off', tone: 'error' },
  offerWindowClosed: { icon: 'event_busy', tone: 'error' },
  counterAccepted: { icon: 'handshake', tone: 'primary' },
  counterRejected: { icon: 'cancel', tone: 'error' },
  clubDeal: { icon: 'swap_horiz', tone: 'secondary' },
  loanReturn: { icon: 'undo', tone: 'secondary' },
  loanReport: { icon: 'query_stats', tone: 'secondary' },
  loanPurchase: { icon: 'shopping_bag', tone: 'primary' },
  loanEnding: { icon: 'hourglass_bottom', tone: 'tertiary' },
  transferBonus: { icon: 'paid', tone: 'tertiary' },
  resale: { icon: 'sell', tone: 'tertiary' },
  contractsEnding: { icon: 'history_edu', tone: 'tertiary' },
  contractsEnded: { icon: 'person_remove', tone: 'error' },
  preContractsJoined: { icon: 'person_add', tone: 'primary' },
  preContractLost: { icon: 'contract', tone: 'error' },
  staffExpiring: { icon: 'badge', tone: 'tertiary' },
  staffLeft: { icon: 'person_remove', tone: 'error' },
  dealEnded: { icon: 'contract', tone: 'tertiary' },
  inDebt: { icon: 'trending_down', tone: 'error' },
  lateWages: { icon: 'money_off', tone: 'error' },
  boardWarning: { icon: 'warning', tone: 'tertiary' },
  boardUltimatum: { icon: 'gavel', tone: 'error' },
  goalReached: { icon: 'verified', tone: 'primary' },
  goalMissed: { icon: 'flag', tone: 'error' },
  dismissed_results: { icon: 'work_off', tone: 'error' },
  dismissed_money: { icon: 'work_off', tone: 'error' },
  dismissed_season: { icon: 'work_off', tone: 'error' },
  jobOffers: { icon: 'work', tone: 'primary' },
  press: { icon: 'mic', tone: 'secondary' },
  lockerRoom: { icon: 'forum', tone: 'secondary' },
  retirements: { icon: 'waving_hand', tone: 'secondary' },
  youth: { icon: 'school', tone: 'primary' },
  youthLeft: { icon: 'school', tone: 'tertiary' },
  scoutReport: { icon: 'visibility', tone: 'secondary' },
  cupDraw: { icon: 'account_tree', tone: 'tertiary' },
  cupChampion: { icon: 'emoji_events', tone: 'tertiary' },
  seasonEnd: { icon: 'emoji_events', tone: 'tertiary' },
  awards: { icon: 'military_tech', tone: 'tertiary' },
  welcome: { icon: 'waving_hand', tone: 'primary' },
  window: { icon: 'public', tone: 'secondary' },
  other: { icon: 'mail', tone: 'secondary' },
} satisfies Record<string, Look>

export type InboxKind = keyof typeof LOOKS

/** Older saves have no key in the texts, but the id still tells what the message is. */
const KINDS_BY_ID: [RegExp, InboxKind][] = [
  [/cup_draw/, 'cupDraw'],
  [/^inbox_offer_expired_/, 'offerExpired'],
  [/^inbox_offer_window_/, 'offerWindowClosed'],
  [/^inbox_offer_/, 'offer'],
  [/^inbox_match_/, 'match'],
  [/^inbox_dm_/, 'injury'],
  [/^locker_/, 'lockerRoom'],
  [/^press_/, 'press'],
  [/^inbox_scout_/, 'scoutReport'],
  [/^inbox_youth_/, 'youth'],
  [/^inbox_awards_/, 'awards'],
  [/^inbox_season_/, 'seasonEnd'],
  [/^inbox_cup_champ_/, 'cupChampion'],
  [/^inbox_welcome_/, 'welcome'],
  [/^inbox_fifa_/, 'window'],
]

export function kindOf(message: InboxMessage): InboxKind {
  const name = message.text?.title.key.split('.')[1] ?? ''
  if (name === 'cupPhaseDraw' || name === 'cupGroupDraw') return 'cupDraw'
  if (name in LOOKS) return name as InboxKind
  return KINDS_BY_ID.find(([pattern]) => pattern.test(message.id))?.[1] ?? 'other'
}

export const lookOf = (message: InboxMessage): Look => LOOKS[kindOf(message)]

/** Only what waits for the manager is urgent, not everything that is new. */
export function needsAnswer(message: InboxMessage): boolean {
  if (message.selectedOptionId) return false
  if (message.options?.length) return true
  return !message.read && ['offer', 'counterAccepted', 'boardUltimatum'].includes(kindOf(message))
}

const paramsOf = ({ text }: InboxMessage): Record<string, LocalizedParam> => ({
  ...text?.subtitle.params,
  ...text?.title.params,
  ...text?.body?.params,
})

function entitiesIn(param: LocalizedParam, find: EntityFinder): LocalizedEntity[] {
  if (typeof param === 'number') return []
  if (typeof param === 'string') return param.split(', ').flatMap((name) => find(name) ?? [])
  if ('entity' in param) return [param]
  if ('list' in param) return param.list.flatMap((item) => entitiesIn(item, find))
  if ('text' in param) {
    return Object.values(param.text.params ?? {}).flatMap((item) => entitiesIn(item, find))
  }
  return []
}

export const entitiesOf = (
  message: InboxMessage,
  param: string,
  find: EntityFinder,
): LocalizedEntity[] => {
  const value = paramsOf(message)[param]
  return value === undefined ? [] : entitiesIn(value, find)
}

/** The player that only the id of the message tells, in older saves. */
function playerIdOf(message: InboxMessage): string | undefined {
  const { id, clubId, actionRoute } = message
  const answer = message.options?.find((option) => option.playerId)?.playerId
  if (answer) return answer
  if (id.startsWith('inbox_youth_')) return id.slice('inbox_youth_'.length)
  const report = `inbox_scout_${clubId}_`
  if (id.startsWith(report)) return id.slice(report.length)
  return /^\/game\/player\/([^?]+)/.exec(actionRoute ?? '')?.[1]
}

/** Everyone and everything that a message is about, once each. */
export function subjectsOf(message: InboxMessage, find: EntityFinder): LocalizedEntity[] {
  const id = playerIdOf(message)
  const named = Object.values(paramsOf(message)).flatMap((param) => entitiesIn(param, find))
  const all: LocalizedEntity[] = [...(id ? [{ entity: 'player' as const, id, name: '' }] : []), ...named]
  return [...new Map(all.map((item) => [`${item.entity}:${item.id}`, item])).values()]
}

/** Older texts only have names: a name that belongs to two of them finds nobody. */
export function createEntityFinder(
  clubs: Club[],
  competitions: Competition[],
  players: Player[],
): EntityFinder {
  const known = new Map<string, LocalizedEntity | null>()
  const add = (name: string | undefined, entity: LocalizedEntity) => {
    if (!name) return
    const other = known.get(name)
    known.set(name, other === undefined || other?.id === entity.id ? entity : null)
  }
  for (const player of players) {
    add(player.name, playerRef(player))
    add(player.displayName, playerRef(player))
  }
  for (const club of clubs) {
    add(club.name, clubRef(club))
    add(club.shortName, clubRef(club))
  }
  for (const item of competitions) {
    add(item.name, competitionRef({ id: baseCompetitionId(item.id), name: item.name }))
  }
  return (name) => known.get(name) ?? undefined
}

export function entityRoute({ entity, id }: LocalizedEntity): RouteLocationRaw {
  return entity === 'competition'
    ? { name: 'competitions', query: { id: baseCompetitionId(id) } }
    : { name: entity, params: { id } }
}

export interface InboxFact {
  icon: string
  /** Key under `inbox.facts`. */
  label: string
  value: string
}

const FACTS: Partial<Record<InboxKind, [param: string, label: string, icon: string][]>> = {
  injury: [['count', 'matchesOut', 'event_busy']],
  clubDeal: [['fee', 'fee', 'payments']],
  loanPurchase: [['fee', 'fee', 'payments']],
  loanEnding: [['date', 'loanUntil', 'event']],
  preContractLost: [['date', 'contractUntil', 'event']],
  transferBonus: [
    ['value', 'bonus', 'paid'],
    ['date', 'dueDate', 'event'],
  ],
  resale: [
    ['fee', 'salePrice', 'payments'],
    ['value', 'yourShare', 'paid'],
  ],
  counterAccepted: [['fee', 'fee', 'payments']],
  counterRejected: [['fee', 'fee', 'payments']],
  staffExpiring: [['date', 'contractUntil', 'event']],
  staffLeft: [['date', 'contractUntil', 'event']],
  boardUltimatum: [['weeks', 'weeksToReact', 'hourglass_bottom']],
  inDebt: [['weeks', 'weeksToLateWages', 'hourglass_bottom']],
  jobOffers: [['count', 'jobOffers', 'work']],
  window: [['limit', 'foreignLimit', 'flag']],
}

/** The numbers and dates of a message, to be seen without reading it. */
export function factsOf(message: InboxMessage): InboxFact[] {
  const params = paramsOf(message)
  const kind = kindOf(message)
  if (kind === 'scoutReport' && params.min !== undefined && params.max !== undefined) {
    const value = `${paramText(params.min)}–${paramText(params.max)}`
    return [{ icon: 'query_stats', label: 'estimatedLevel', value }]
  }
  return (FACTS[kind] ?? []).flatMap(([param, label, icon]) => {
    const value = params[param]
    // A loan has no fee, and a resale without profit gives nothing
    const isEmpty = typeof value === 'object' && 'money' in value && value.money === 0
    return value === undefined || isEmpty ? [] : [{ icon, label, value: paramText(value) }]
  })
}

export interface InboxAction {
  /** Key under `inbox.actions`: it names the screen that opens. */
  label: string
  icon: string
  to: RouteLocationRaw
}

const go = (label: string, icon: string, name: string, tab?: string): InboxAction => ({
  label,
  icon,
  to: { name, ...(tab ? { query: { tab } } : {}) },
})

const ACTIONS: Partial<Record<InboxKind, InboxAction[]>> = {
  injury: [go('viewSquad', 'groups', 'squad'), go('viewTactics', 'strategy', 'tactics')],
  offerExpired: [go('viewIncoming', 'inbox', 'transfers', 'incoming')],
  offerWindowClosed: [go('viewIncoming', 'inbox', 'transfers', 'incoming')],
  counterRejected: [go('viewIncoming', 'inbox', 'transfers', 'incoming')],
  clubDeal: [
    { ...go('viewDeals', 'history', 'transfers'), to: { name: 'transfers', query: { tab: 'history', scope: 'league' } } },
  ],
  loanReturn: [go('viewSquad', 'groups', 'squad')],
  loanReport: [go('viewSquad', 'groups', 'squad')],
  transferBonus: [go('viewObligations', 'receipt_long', 'transfers', 'obligations')],
  resale: [go('viewObligations', 'receipt_long', 'transfers', 'obligations')],
  contractsEnding: [go('viewSquad', 'groups', 'squad')],
  preContractsJoined: [go('viewSquad', 'groups', 'squad'), go('viewTactics', 'strategy', 'tactics')],
  contractsEnded: [go('viewSquad', 'groups', 'squad'), go('goToMarket', 'storefront', 'transfers', 'market')],
  staffExpiring: [go('viewStaff', 'badge', 'staff')],
  staffLeft: [go('viewStaff', 'badge', 'staff')],
  inDebt: [go('viewFinances', 'account_balance_wallet', 'finances'), go('viewDebts', 'credit_score', 'finances', 'debts')],
  lateWages: [go('viewFinances', 'account_balance_wallet', 'finances'), go('viewWages', 'payments', 'finances', 'wages')],
  boardWarning: [go('viewBoard', 'handshake', 'finances', 'overview')],
  boardUltimatum: [go('viewBoard', 'handshake', 'finances', 'overview')],
  goalReached: [go('viewBoard', 'handshake', 'finances', 'overview')],
  goalMissed: [go('viewBoard', 'handshake', 'finances', 'overview')],
  dismissed_results: [go('viewJobs', 'work', 'history', 'jobs')],
  dismissed_money: [go('viewJobs', 'work', 'history', 'jobs')],
  dismissed_season: [go('viewJobs', 'work', 'history', 'jobs')],
  jobOffers: [go('viewJobs', 'work', 'history', 'jobs')],
  lockerRoom: [go('viewSquad', 'groups', 'squad')],
  retirements: [go('viewSquad', 'groups', 'squad')],
  youth: [go('viewYouth', 'school', 'youth')],
  youthLeft: [go('viewYouth', 'school', 'youth')],
  scoutReport: [go('viewReports', 'description', 'scout', 'reports')],
  awards: [go('viewHistory', 'history', 'history', 'seasons')],
  welcome: [go('viewSquad', 'groups', 'squad'), go('viewTactics', 'strategy', 'tactics')],
  window: [go('goToMarket', 'storefront', 'transfers', 'market')],
}

/** Kinds about one player, whose contract is what matters in some of them. */
const PLAYER_ACTIONS: Partial<Record<InboxKind, 'viewPlayer' | 'viewContract'>> = {
  injury: 'viewPlayer',
  youth: 'viewPlayer',
  scoutReport: 'viewPlayer',
  lockerRoom: 'viewPlayer',
  offerExpired: 'viewPlayer',
  offerWindowClosed: 'viewPlayer',
  counterRejected: 'viewPlayer',
  loanReport: 'viewPlayer',
  loanPurchase: 'viewContract',
  loanEnding: 'viewContract',
  preContractLost: 'viewContract',
}

const inCompetition = (
  label: string,
  icon: string,
  id: string,
  tab: string,
  season?: string,
): InboxAction => ({
  label,
  icon,
  to: {
    name: 'competitions',
    query: { id: baseCompetitionId(id), tab, ...(season ? { season } : {}) },
  },
})

/** Where the message leads. The label and the place come together, so they never disagree. */
export function actionsOf(message: InboxMessage, find: EntityFinder): InboxAction[] {
  const kind = kindOf(message)
  const subjects = subjectsOf(message, find)
  const actions: InboxAction[] = []

  const player = subjects.find(({ entity }) => entity === 'player')
  const playerAction = PLAYER_ACTIONS[kind]
  if (player && playerAction) {
    actions.push({
      label: playerAction,
      icon: 'person',
      to: {
        name: 'player',
        params: { id: player.id },
        ...(playerAction === 'viewContract' ? { query: { tab: 'contract' } } : {}),
      },
    })
  }
  if (kind === 'match') {
    const id = message.id.replace(/^inbox_match_/, '')
    actions.push({ label: 'viewMatch', icon: 'sports_soccer', to: { name: 'match', params: { id } } })
  }
  if (kind === 'dealEnded') {
    const isBroadcast = message.text?.title.key.includes('broadcast')
    actions.push(
      isBroadcast
        ? go('viewBroadcast', 'live_tv', 'finances', 'broadcast')
        : go('viewSponsors', 'handshake', 'finances', 'sponsors'),
    )
  }

  const competition = subjects.find(({ entity }) => entity === 'competition')
  const cupId = cupIdFromDraw(message) ?? competition?.id
  if (kind === 'cupDraw') {
    const season = message.date.slice(0, 4)
    actions.push(
      cupId
        ? inCompetition('viewBracket', 'account_tree', cupId, 'bracket', season)
        : go('viewCompetitions', 'emoji_events', 'competitions'),
    )
  } else if (kind === 'cupChampion' || kind === 'seasonEnd') {
    actions.push(
      competition
        ? inCompetition(
            kind === 'seasonEnd' ? 'viewFinalTable' : 'viewCompetition',
            kind === 'seasonEnd' ? 'leaderboard' : 'emoji_events',
            competition.id,
            kind === 'seasonEnd' ? 'table' : 'overview',
            // The season that ended, not the one that begins
            /^\d{4}/.exec(String(paramsOf(message).season ?? ''))?.[0],
          )
        : go('viewCompetitions', 'emoji_events', 'competitions'),
    )
  } else if (competition && (kind === 'match' || kind === 'welcome')) {
    actions.push(inCompetition('viewCompetition', 'emoji_events', competition.id, 'overview'))
  }
  return [...actions, ...(ACTIONS[kind] ?? [])]
}
