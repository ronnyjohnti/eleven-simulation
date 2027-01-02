import {
  compareCareerDates,
  isBorrowed,
  loanStartOf,
  summarizeLoanSpell,
  withDetails,
} from '@eleven/simulation-engine'
import type { LoanSpell, Player } from '@eleven/shared-types'
import type { SaveDatabase } from '@/db/saveDatabase'

type LoanTables = Pick<SaveDatabase, 'matches' | 'match_reports' | 'transfers'>

/** What the player did for the club that has him now, since the loan began. */
async function readLoanSpell(
  db: LoanTables,
  { id, clubId }: Player & { clubId: string },
): Promise<LoanSpell> {
  const [transfers, home, away] = await Promise.all([
    db.transfers.where('playerId').equals(id).toArray(),
    db.matches.where('homeClubId').equals(clubId).toArray(),
    db.matches.where('awayClubId').equals(clubId).toArray(),
  ])
  const startedAt = loanStartOf(transfers, id, clubId)
  const matches = [...home, ...away].filter(
    ({ status, date }) =>
      status === 'simulated' && (!startedAt || compareCareerDates(date, startedAt) >= 0),
  )
  const reports = await db.match_reports.bulkGet(matches.map((match) => match.id))
  const detailed = matches.map((match, index) => withDetails(match, reports[index]))
  return summarizeLoanSpell(id, clubId, detailed, startedAt)
}

/** The players of the club whose loans end until the date, which few weeks have. */
export function readEndingLoans(
  db: LoanTables,
  players: Player[],
  ownerId: string,
  until: string,
): Promise<LoanSpell[]> {
  const returning = players.filter(
    (player): player is Player & { clubId: string } =>
      Boolean(player.clubId) &&
      isBorrowed(player) &&
      player.loan!.loanedFromClubId === ownerId &&
      compareCareerDates(player.loan!.loanUntil, until) <= 0,
  )
  return Promise.all(returning.map((player) => readLoanSpell(db, player)))
}
