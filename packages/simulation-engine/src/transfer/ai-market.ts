import type { Player, Club } from '@eleven/shared-types'
import type { TransferOffer } from '@eleven/shared-types'
import { SeededRandom } from '../utils/rng'

/** Buyers offer between 90% and 130% of the market value. */
const MIN_OFFER_RATIO = 0.9
const OFFER_RATIO_RANGE = 0.4

/**
 * Generate AI offers deterministically. Only clubs with type 'buyer' make offers, and only for
 * players whose market value they can pay.
 */
export function generateAIOffers(
  clubs: Club[],
  players: Player[],
  seed: number,
  date = new Date().toISOString(),
  managedClubId?: string,
): TransferOffer[] {
  const rng = new SeededRandom(seed)
  const offers: TransferOffer[] = []

  const buyers = clubs.filter((c) => c.aiProfile.type === 'buyer')

  // pick up to 5 random seller players as targets
  const sellerPlayers = players.filter((player) => clubs.some((club) => club.id === player.clubId))

  const targets = managedClubId
    ? sellerPlayers.filter((player) => player.clubId === managedClubId)
    : sellerPlayers
  const buyersFor = (player: Player): Club[] => {
    const minFee = Math.max(10_000, player.value * MIN_OFFER_RATIO)
    return buyers.filter(
      (buyer) =>
        buyer.id !== player.clubId &&
        buyer.finances.balance >= minFee &&
        buyer.finances.transferBudget >= minFee,
    )
  }
  const wanted = rng
    .shuffle(targets)
    .filter((player) => buyersFor(player).length > 0)
    .slice(0, managedClubId ? 1 : 5)
  for (const player of wanted) {
    const seller = clubs.find((club) => club.id === player.clubId)
    if (!seller) continue
    const targetFee = Math.round(player.value * (MIN_OFFER_RATIO + rng.next() * OFFER_RATIO_RANGE))
    const eligibleBuyers = buyersFor(player)
    const buyer = eligibleBuyers[rng.nextInt(0, eligibleBuyers.length - 1)]
    if (!buyer) continue
    const fee = Math.min(targetFee, buyer.finances.balance, buyer.finances.transferBudget)
    // occasionally skip to keep offer count low
    if (!managedClubId && rng.next() < 0.5) continue
    const patienceDays = rng.nextInt(1, 14)
    const deadlineDate = new Date(new Date(date).getTime() + patienceDays * 24 * 60 * 60 * 1000).toISOString()
    offers.push({
      id: `ai_${seed}_${player.id}_${buyer.id}`,
      playerId: player.id,
      fromClubId: buyer.id,
      toClubId: seller.id,
      type: 'permanent',
      fee,
      salary: Math.round(player.salary * (1.1 + rng.next() * 0.3)),
      contractYears: rng.nextInt(2, 4),
      status: 'pending',
      date,
      patienceDays,
      responseDeadline: deadlineDate,
    })
  }

  return offers
}
