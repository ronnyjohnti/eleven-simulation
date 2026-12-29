import type { Club, Competition, LocalizedEntity, LocalizedParam, LocalizedText, Player } from '@eleven/shared-types'

export function localized(key: string, params?: Record<string, LocalizedParam>): LocalizedText {
  return params ? { key, params } : { key }
}

/** The people, clubs and competitions of a text keep who they are, so that it can link to them. */
export const playerRef = (player: Pick<Player, 'id' | 'name' | 'displayName'>): LocalizedEntity => ({
  entity: 'player',
  id: player.id,
  name: player.displayName ?? player.name,
})
export const clubRef = (club: Pick<Club, 'id' | 'name'>): LocalizedEntity => ({
  entity: 'club',
  id: club.id,
  name: club.name,
})
export const competitionRef = (
  competition: Pick<Competition, 'id' | 'name'>,
): LocalizedEntity => ({ entity: 'competition', id: competition.id, name: competition.name })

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
