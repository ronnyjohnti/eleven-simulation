import type { LocalizedParam, LocalizedText } from '@eleven/shared-types'

export function localized(key: string, params?: Record<string, LocalizedParam>): LocalizedText {
  return params ? { key, params } : { key }
}

/** Error the player can cause: it carries a translatable text besides the developer message. */
export class LocalizedError extends Error {
  constructor(
    readonly text: LocalizedText,
    message: string = text.key,
  ) {
    super(message)
    this.name = 'LocalizedError'
  }
}
