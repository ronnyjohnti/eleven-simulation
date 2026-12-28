import type { ComposerTranslation } from 'vue-i18n'
import type { VenueOwner } from '@eleven/shared-types'

/** Who a stadium belongs to, by name whenever it is known. */
export function venueOwnerName(
  t: ComposerTranslation,
  owner: VenueOwner,
  clubName: (id: string) => string | undefined,
): string {
  if (owner.type === 'club') return clubName(owner.clubId) ?? owner.clubId
  return owner.name || t(`stadiumOwners.${owner.type}`)
}
