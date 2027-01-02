import type {
  Competition,
  FinanceCategory,
  FinanceEntry,
  InboxMessage,
  InboxOption,
  LocalizedEntity,
  LocalizedParam,
  LocalizedText,
  Player,
  TransferOffer,
} from '@eleven/shared-types'
import { LocalizedError, cupPhaseText } from '@eleven/simulation-engine'
import { i18n } from '@/i18n'
import { currencyOfClub, displayCurrency, formatMoney, formatOriginalMoney } from './money'

type Translate = (key: string, params: Record<string, string | number>, plural?: number) => string

const { t, te } = i18n.global as unknown as { t: Translate; te: (key: string) => boolean }

export function currentLocale(): string {
  return (i18n.global.locale as unknown as { value: string }).value
}

/** Dates are stored in UTC; reading them locally could show the previous day. */
export function formatGameDate(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString(currentLocale(), { timeZone: 'UTC' })
}

/** Finds who a name of an older save belongs to, when only the name was kept. */
export type EntityFinder = (name: string) => LocalizedEntity | undefined
/** A piece of a text: words, or someone with a screen of its own. */
export type TextPart = string | LocalizedEntity

// Private characters, that no text has, keep the place of each entity while it is translated
const ENTITY_MARK = /\uE000(\d+)\uE001/

const markOf = (entity: LocalizedEntity, found: LocalizedEntity[]) =>
  `\uE000${found.push(entity) - 1}\uE001`

function readParam(
  param: LocalizedParam,
  found: LocalizedEntity[],
  find?: EntityFinder,
): string | number {
  const read = (item: LocalizedParam) => readParam(item, found, find)
  if (typeof param === 'number') return param
  if (typeof param === 'string') {
    if (!find) return param
    return param
      .split(', ')
      .map((name) => {
        const entity = find(name)
        return entity ? markOf({ ...entity, name }, found) : name
      })
      .join(', ')
  }
  if ('entity' in param) return markOf(param, found)
  if ('list' in param) return param.list.map(read).join(', ')
  if ('text' in param) return compose(param.text, found, find)
  if ('date' in param) return formatGameDate(param.date)
  return param.currency
    ? formatOriginalMoney(param.money, param.currency)
    : formatMoney(param.money)
}

/** The text with a mark in the place of each entity, which goes to `found`. */
function compose(text: LocalizedText, found: LocalizedEntity[], find?: EntityFinder): string {
  const params = Object.fromEntries(
    Object.entries(text.params ?? {}).map(([name, param]) => [name, readParam(param, found, find)]),
  )
  return typeof params.count === 'number' ? t(text.key, params, params.count) : t(text.key, params)
}

const splitMarks = (text: string, found: LocalizedEntity[]): TextPart[] =>
  text
    .split(ENTITY_MARK)
    .map((part, index) => (index % 2 === 1 ? found[Number(part)]! : part))
    .filter((part) => part !== '')

/** The text in the current language, with who it names apart from the words. */
export function textParts(text: LocalizedText, find?: EntityFinder): TextPart[] {
  const found: LocalizedEntity[] = []
  return splitMarks(compose(text, found, find), found)
}

const plain = (parts: TextPart[]) =>
  parts.map((part) => (typeof part === 'string' ? part : part.name)).join('')

/** A value of a text alone, as the text shows it. */
export function paramText(param: LocalizedParam): string {
  const found: LocalizedEntity[] = []
  return plain(splitMarks(String(readParam(param, found)), found))
}

/** Name of a cup phase, and of its matchday, in the current language. */
export function cupPhaseLabel(cup: Competition, round: number, matchday?: number): string {
  return paramText(cupPhaseText(cup, round, matchday))
}

/** Text of a saved key in the current language. */
export const translate = (text: LocalizedText): string => plain(textParts(text))

/** Older saves only have the text itself, in Portuguese. */
function translateOr(text: LocalizedText | undefined, savedText: string | undefined): string {
  return text ? translate(text) : (savedText ?? '')
}

export function messageTitle(message: InboxMessage): string {
  return translateOr(message.text?.title, message.title)
}

export function messageSubtitle(message: InboxMessage): string {
  return translateOr(message.text?.subtitle, message.subtitle)
}

export function messageBody(message: InboxMessage): string {
  return translateOr(message.text?.body, message.body)
}

/** The subtitle or the body of a message, with links to who it names. */
export function messageParts(
  message: InboxMessage,
  part: 'subtitle' | 'body',
  find: EntityFinder,
): TextPart[] {
  const text = message.text?.[part]
  if (text) return textParts(text, find)
  const saved = message.text ? undefined : message[part]
  return saved ? [saved] : []
}

export function optionLabel(option: InboxOption): string {
  return translateOr(option.text?.label, option.label)
}

export function optionResponse(option: InboxOption): string {
  return translateOr(option.text?.response, option.responseMessage)
}

export function offerResponse(offer: TransferOffer): string {
  return translateOr(offer.responseText, offer.responseReason)
}

const OFFER_MESSAGE_PREFIX = /^inbox_offer_(expired_|window_|eval_)?/

export function isOfferMessage(message: InboxMessage): boolean {
  return OFFER_MESSAGE_PREFIX.test(message.id)
}

export function offerIdFromMessage(message: InboxMessage): string {
  return message.id.replace(OFFER_MESSAGE_PREFIX, '')
}

/** Older saves lost the first fee in the offer when countering, but the message still has it. */
export function withOriginalTerms(offer: TransferOffer, message: InboxMessage): TransferOffer {
  if (offer.originalTerms || offer.status !== 'countered') return offer
  const fee = message.text?.subtitle.params?.fee
  return typeof fee === 'object' && 'money' in fee
    ? { ...offer, originalTerms: { fee: fee.money } }
    : offer
}

export function cupIdFromDraw(message: InboxMessage): string | undefined {
  return /^inbox_cup_draw_(.+)_r\d+$/.exec(message.id)?.[1]
}

/** The engine pays wages by the week; the game always shows them by the month of four weeks. */
const WEEKS_PER_MONTH = 4

export const toMonthlyWage = (weekly: number) => weekly * WEEKS_PER_MONTH
export const toWeeklyWage = (monthly: number) => Math.round(monthly / WEEKS_PER_MONTH)

export function formatMonthlyWage(weekly: number, currency = displayCurrency.value): string {
  return formatOriginalMoney(toMonthlyWage(weekly), currency, t('player.monthly', {}))
}

/** The wage in the currency of the club with which the player has his contract. */
export const formatPlayerWage = (player: Player) =>
  formatMonthlyWage(player.salary, currencyOfClub(player.loan?.loanedFromClubId ?? player.clubId))

const LEGACY_FINANCE_CATEGORIES: Record<string, FinanceCategory> = {
  Patrocínio: 'sponsorship',
  'Receitas fixas': 'operating',
  Ingressos: 'tickets',
  Salários: 'wages',
  Juros: 'interest',
  Infraestrutura: 'infrastructure',
  Transferência: 'transfer',
  'Juros de Transferência': 'transfer_interest',
}

export function financeCategoryCode(category: string): string {
  return LEGACY_FINANCE_CATEGORIES[category] ?? category
}

export function financeCategoryLabel(category: string): string {
  const key = `finances.categories.${financeCategoryCode(category)}`
  return te(key) ? t(key, {}) : category
}

export function financeDescription(entry: FinanceEntry): string {
  return translateOr(entry.text, entry.description) || financeCategoryLabel(entry.category)
}

/** Message for the player; the detail of an unexpected failure goes to the console. */
export function errorText(cause: unknown, fallbackKey = 'errors.unexpected'): string {
  if (cause instanceof LocalizedError) return translate(cause.text)
  if (cause instanceof SyntaxError) return t('errors.invalidJson', {})
  console.error(cause)
  return t(fallbackKey, {})
}
