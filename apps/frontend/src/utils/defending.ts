import type { DefensiveActions } from '@eleven/shared-types'
import { localized } from '@eleven/simulation-engine'
import { translate } from './gameText'

const COUNTED = ['saves', 'tackles', 'interceptions', 'clearances', 'blocks'] as const

/** What the player did to defend, without what he did not do. */
export function defendingText(actions: DefensiveActions | undefined): string {
  if (!actions) return ''
  return [
    ...COUNTED.filter((key) => actions[key] > 0).map((key) =>
      translate(localized(`match.defending.${key}`, { count: actions[key] })),
    ),
    ...(actions.duels > 0
      ? [
          translate(
            localized('match.defending.duels', { won: actions.duelsWon, total: actions.duels }),
          ),
        ]
      : []),
  ].join(' • ')
}
