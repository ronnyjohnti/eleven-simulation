import type { InboxMessage, StaffMember } from '@eleven/shared-types'
import { daysBetweenCareerDates, toCareerDateKey } from '../transfer/dates'
import { localized } from '../utils/localized'

/** The manager hears about it in the week that crosses this limit. */
const WARNING_DAYS = 28

export interface StaffContractsPlan {
  leavingIds: string[]
  messages: InboxMessage[]
}

/** Who leaves with the contract over, and who is about to. */
export function planStaffContracts(
  staff: StaffMember[],
  clubId: string,
  date: string,
): StaffContractsPlan {
  const plan: StaffContractsPlan = { leavingIds: [], messages: [] }
  for (const member of staff) {
    const daysLeft = daysBetweenCareerDates(date, member.contractUntil)
    const isLeaving = daysLeft <= 0
    if (isLeaving) plan.leavingIds.push(member.id)
    if (!isLeaving && (daysLeft > WARNING_DAYS || daysLeft <= WARNING_DAYS - 7)) continue
    const news = isLeaving ? 'staffLeft' : 'staffExpiring'
    plan.messages.push({
      id: `inbox_${news}_${member.id}_${toCareerDateKey(member.contractUntil)}`,
      clubId,
      date,
      category: 'finance',
      text: {
        title: localized(`news.${news}.title`, { name: member.name }),
        subtitle: localized(`news.${news}.subtitle`, { date: { date: member.contractUntil } }),
      },
      read: false,
      actionRoute: '/game/staff',
    })
  }
  return plan
}
