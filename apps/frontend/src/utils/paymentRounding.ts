import type { TransferInstallment } from '@eleven/shared-types'

/** Each amount typed in another currency is rounded, so together they may miss by some euros. */
export const roundingTolerance = (payments: number) => payments + 1

/** Payments that miss the total only by the rounding of the exchange get it right in the last one. */
export function settleRounding(
  schedule: TransferInstallment[],
  total: number,
): TransferInstallment[] {
  const missing = total - schedule.reduce((sum, { amount }) => sum + amount, 0)
  if (missing === 0 || Math.abs(missing) > roundingTolerance(schedule.length)) return schedule
  return schedule.map((item, index) =>
    index === schedule.length - 1 ? { ...item, amount: item.amount + missing } : item,
  )
}
