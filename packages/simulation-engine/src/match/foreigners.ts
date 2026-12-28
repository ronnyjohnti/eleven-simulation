import type { Competition, Player } from '@eleven/shared-types'
import { countryIso2 } from '../utils/countries'

/** The rule that a team follows in a match: how many foreigners, and who counts as one. */
export interface ForeignerRule {
  limit: number
  countryCode: string
}

export function foreignerRule(
  competition: Pick<Competition, 'rules'> | undefined,
  countryCode: string | undefined,
): ForeignerRule | undefined {
  const limit = competition?.rules.foreignPlayerLimit
  if (typeof limit !== 'number' || !countryCode) return undefined
  return { limit, countryCode }
}

/** The databases write the same country in more than one way; an unknown one counts as local. */
export function isForeigner(player: Pick<Player, 'nationality'>, countryCode: string): boolean {
  const own = countryIso2(countryCode)
  const other = countryIso2(player.nationality)
  return Boolean(own && other) && own !== other
}

const TEAM = 11

/**
 * Who a team can take to a match, given the players in order of preference: the last foreigners
 * above the limit stay out, unless the team would not have eleven players without them.
 */
export function withinForeignerLimit(preferred: Player[], rule: ForeignerRule | undefined): Player[] {
  if (!rule) return preferred
  let foreigners = 0
  const left: Player[] = []
  const allowed = preferred.filter((player) => {
    if (!isForeigner(player, rule.countryCode) || ++foreigners <= rule.limit) return true
    left.push(player)
    return false
  })
  return [...allowed, ...left.slice(0, Math.max(0, TEAM - allowed.length))]
}
