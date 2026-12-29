import {
  averageWeekResult,
  getStaffWages,
  installmentYear,
  type BudgetOutlook,
} from '@eleven/simulation-engine'
import type { SaveDatabase } from '@/db/saveDatabase'

const WEEKS_IN_YEAR = 52

/** What the club expects to earn until its next budget for signings, if nothing changes. */
export async function readBudgetOutlook(
  db: SaveDatabase,
  clubId: string,
  date: string,
): Promise<BudgetOutlook | undefined> {
  const [club, players, home, away, staff] = await Promise.all([
    db.clubs.get(clubId),
    db.players.where('clubId').equals(clubId).or('loan.loanedFromClubId').equals(clubId).toArray(),
    db.matches.where('homeClubId').equals(clubId).toArray(),
    db.matches.where('awayClubId').equals(clubId).toArray(),
    db.staff.where('clubId').equals(clubId).toArray(),
  ])
  if (!club) return undefined
  const weekly = averageWeekResult({
    club,
    players,
    matches: [...home, ...away],
    date,
    staffWages: getStaffWages(staff),
  })
  return { year: installmentYear({ dueDate: date }), yearlyResult: weekly * WEEKS_IN_YEAR }
}
