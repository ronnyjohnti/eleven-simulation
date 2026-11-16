import type { Player, Club } from '@eleven/shared-types'
import type { TransferOffer } from '@eleven/shared-types'
import { SeededRandom } from '../utils/rng'
import { calculateMarketValue } from './valuation'

// STUB: deterministic AI market for build-health.

/**
 * Generate AI offers deterministically. Clubs with type 'buyer' are more likely to generate offers.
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
  const shuffled = rng.shuffle(targets).slice(0, managedClubId ? 1 : 5)
  for (const player of shuffled) {
    const seller = clubs.find((club) => club.id === player.clubId)
    if (!seller) continue
    const market = calculateMarketValue(player, seller.reputation)
    const targetFee = Math.round(market * (0.9 + rng.next() * 0.4))
    const eligibleBuyers = buyers.filter(
      (buyer) =>
        buyer.id !== player.clubId &&
        buyer.finances.balance >= 10_000 &&
        buyer.finances.transferBudget >= 10_000,
    )
    if (eligibleBuyers.length === 0) continue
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
