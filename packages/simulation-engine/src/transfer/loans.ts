import type { LoanDeal, Player, PlayerLoan, TransferOffer } from '@eleven/shared-types'

/** What the player carries while he plays for a club that borrowed him. */
export function loanOfDeal(deal: LoanDeal): PlayerLoan {
  return {
    loanedFromClubId: deal.fromClubId,
    loanUntil: deal.endDate,
    wageSharePercentage: Math.round(Math.max(0, Math.min(1, deal.salaryShare)) * 100),
  }
}

/** The club that borrowed a player cannot sell, lend or release him. */
export function isBorrowed(player: Player): boolean {
  return Boolean(player.loan && player.loan.loanedFromClubId !== player.clubId)
}

/** Part of the wage that the club pays, from 0 to 1: during a loan, two clubs may share it. */
export function wageShareOf(player: Player, clubId: string): number {
  const { loan } = player
  if (!loan || !isBorrowed(player)) return 1
  const borrowerShare = Math.max(0, Math.min(100, loan.wageSharePercentage ?? 100)) / 100
  return loan.loanedFromClubId === clubId ? 1 - borrowerShare : borrowerShare
}

/** Weekly wage of the player that leaves the cash of the club. */
export const wagePaidBy = (player: Player, clubId: string) =>
  Math.round(player.salary * wageShareOf(player, clubId))

/** The squad and the players lent to other clubs, whose wages the club may still share. */
export const playersOnPayroll = (players: Player[], clubId: string) =>
  players.filter((player) => player.clubId === clubId || player.loan?.loanedFromClubId === clubId)

/** Players on the payroll of each club. */
export function payrollsByClub(players: Iterable<Player>): Map<string, Player[]> {
  const payrolls = new Map<string, Player[]>()
  for (const player of players) {
    const owner = isBorrowed(player) ? player.loan!.loanedFromClubId : undefined
    for (const clubId of [player.clubId, owner]) {
      if (!clubId) continue
      const payroll = payrolls.get(clubId)
      if (payroll) payroll.push(player)
      else payrolls.set(clubId, [player])
    }
  }
  return payrolls
}

/** Loans in progress, from the deals of the career and from the database where it began. */
export function loansInProgress(offers: TransferOffer[], players: Player[]): LoanDeal[] {
  const deals = offers.flatMap(({ status, type, loan }) =>
    status === 'accepted' && type === 'loan' && loan ? [loan] : [],
  )
  const known = new Set(deals.map(({ playerId, toClubId }) => `${playerId}:${toClubId}`))
  return [
    ...deals,
    ...players.flatMap((player): LoanDeal[] =>
      player.loan && player.clubId && isBorrowed(player) && !known.has(`${player.id}:${player.clubId}`)
        ? [
            {
              id: `loan_${player.id}`,
              playerId: player.id,
              fromClubId: player.loan.loanedFromClubId,
              toClubId: player.clubId,
              startDate: player.loan.loanUntil,
              endDate: player.loan.loanUntil,
              salaryShare: wageShareOf(player, player.clubId),
            },
          ]
        : [],
    ),
  ]
}

/** Offers that the club can still answer: the player is its own and did not leave meanwhile. */
export function offersForClub(
  offers: TransferOffer[],
  players: Player[],
  clubId: string,
): TransferOffer[] {
  const own = new Set(
    players.filter((player) => player.clubId === clubId && !isBorrowed(player)).map(({ id }) => id),
  )
  return offers.filter(
    (offer) => offer.status === 'pending' && offer.toClubId === clubId && own.has(offer.playerId),
  )
}
