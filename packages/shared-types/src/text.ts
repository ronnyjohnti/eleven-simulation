import type { CurrencyCode } from './finance'

/** Values formatted for the reader's language only when the text is displayed. */
export type LocalizedParam =
  | string
  | number
  /** In euros; with a currency, it is shown in it and in the one of the reader. */
  | { money: number; currency?: CurrencyCode }
  | { date: string }
  | { text: LocalizedText }
  | LocalizedEntity
  /** Several values one after another. */
  | { list: LocalizedParam[] }

/** Someone or something named in a text, which has a screen of its own. */
export interface LocalizedEntity {
  entity: 'player' | 'club' | 'competition'
  id: string
  name: string
}

/** Text stored as a translation key, so the same save can be read in any language. */
export interface LocalizedText {
  key: string
  params?: Record<string, LocalizedParam>
}
