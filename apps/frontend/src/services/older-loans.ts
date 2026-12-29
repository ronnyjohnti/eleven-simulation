import { compareCareerDates, loanOfDeal } from '@eleven/simulation-engine'
import type { LoanDeal, Player } from '@eleven/shared-types'
import type { SaveDatabase } from '@/db/saveDatabase'

/** Careers in which only the deal knew about the loan: now the player carries its terms too. */
export async function recordLoansOnPlayers(db: SaveDatabase, currentDate: string): Promise<void> {
  const accepted = await db.transfer_offers.where('status').equals('accepted').toArray()
  const wasBought = (deal: LoanDeal) =>
    accepted.some(
      ({ type, playerId, fromClubId, date }) =>
        type === 'permanent' &&
        playerId === deal.playerId &&
        fromClubId === deal.toClubId &&
        compareCareerDates(date, deal.startDate) >= 0,
    )
  const deals = accepted
    .flatMap(({ type, loan }) => (type === 'loan' && loan ? [loan] : []))
    .filter((deal) => compareCareerDates(deal.endDate, currentDate) > 0 && !wasBought(deal))
    .sort((a, b) => compareCareerDates(a.endDate, b.endDate))
  const players = await db.players.bulkGet(deals.map(({ playerId }) => playerId))
  const updated = new Map<string, Player>()
  deals.forEach((deal, index) => {
    const player = players[index]
    if (player && !player.loan && player.clubId === deal.toClubId) {
      updated.set(player.id, { ...player, loan: loanOfDeal(deal) })
    }
  })
  if (updated.size > 0) await db.players.bulkPut([...updated.values()])
}
