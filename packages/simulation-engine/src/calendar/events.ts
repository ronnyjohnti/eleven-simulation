import type { Player, InboxMessage } from '@eleven/shared-types'
import { hashSeed } from '../transfer/dates'
import { localized } from '../utils/localized'
import { SeededRandom } from '../utils/rng'

/**
 * Generates an optional weekly dilemma (Press Conference or Locker Room meeting)
 * using independent salted seeds to ensure a true ~30% trigger rate and an unbiased
 * 50/50 split between Press Conference and Locker Room events.
 */
export function generateWeeklyDilemma(
  saveId: string,
  playerClubId: string,
  dateIso: string,
  squadPlayers: Player[],
): InboxMessage | null {
  if (squadPlayers.length === 0) return null
  const dateKey = dateIso.slice(0, 10)

  // Use separate, salted seeds so trigger and type are completely uncorrelated
  const triggerSeed = hashSeed(`${saveId}:${playerClubId}:event-trigger:${dateKey}`)
  const typeSeed = hashSeed(`${saveId}:${playerClubId}:event-type:${dateKey}`)

  const triggerRng = new SeededRandom(triggerSeed)
  // ~30% chance per week
  if (triggerRng.next() >= 0.3) return null

  // Uncorrelated 50/50 lottery utilizing full avalanche entropy
  const typeRng = new SeededRandom(typeSeed)
  const isPressConference = typeRng.next() < 0.5

  if (isPressConference) {
    return {
      id: `press_${dateKey}`,
      clubId: playerClubId,
      date: dateIso,
      category: 'press',
      text: {
        title: localized('news.press.title'),
        subtitle: localized('news.press.subtitle'),
        body: localized('news.press.body'),
      },
      read: false,
      options: [
        {
          id: 'opt_1',
          text: {
            label: localized('news.press.attack.label'),
            response: localized('news.press.attack.response', { morale: 4 }),
          },
          moraleDelta: 4,
        },
        {
          id: 'opt_2',
          text: {
            label: localized('news.press.defend.label'),
            response: localized('news.press.defend.response', { morale: 2 }),
          },
          moraleDelta: 2,
        },
        {
          id: 'opt_3',
          text: {
            label: localized('news.press.silent.label'),
            response: localized('news.press.silent.response'),
          },
          moraleDelta: 0,
        },
      ],
    }
  }

  const playerSeed = hashSeed(`${saveId}:${playerClubId}:event-player:${dateKey}`)
  const unhappyPlayer =
    squadPlayers.find((p) => (p.morale ?? 70) < 65) ??
    squadPlayers[playerSeed % squadPlayers.length]!
  const player = unhappyPlayer.displayName || unhappyPlayer.name

  return {
    id: `locker_${unhappyPlayer.id}_${dateKey}`,
    clubId: playerClubId,
    date: dateIso,
    category: 'locker_room',
    text: {
      title: localized('news.lockerRoom.title', { player }),
      subtitle: localized('news.lockerRoom.subtitle'),
      body: localized('news.lockerRoom.body', { player }),
    },
    read: false,
    options: [
      {
        id: 'opt_1',
        text: {
          label: localized('news.lockerRoom.promise.label'),
          response: localized('news.lockerRoom.promise.response', { player, morale: 10 }),
        },
        moraleDelta: 10,
        playerId: unhappyPlayer.id,
      },
      {
        id: 'opt_2',
        text: {
          label: localized('news.lockerRoom.demand.label'),
          response: localized('news.lockerRoom.demand.response', { player, morale: 4 }),
        },
        moraleDelta: -4,
        playerId: unhappyPlayer.id,
      },
      {
        id: 'opt_3',
        text: {
          label: localized('news.lockerRoom.sell.label'),
          response: localized('news.lockerRoom.sell.response', { player }),
        },
        moraleDelta: 0,
        playerId: unhappyPlayer.id,
      },
    ],
  }
}
