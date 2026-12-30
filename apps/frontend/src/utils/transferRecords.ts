import type { TransferRecord } from '@eleven/shared-types'
import { i18n } from '@/i18n'
import { currencyOfDeal, formatOriginalMoney } from './money'

const { t } = i18n.global as unknown as {
  t: (key: string, params?: Record<string, string>) => string
}

/** The end of a loan is kept as a loan in the other direction. */
const isLoanReturn = ({ id }: TransferRecord) => id.startsWith('loan_return_')

/** Who comes back from a loan and leaves on the same day did it in this order. */
export const newestTransfersFirst = (records: TransferRecord[]): TransferRecord[] =>
  [...records].sort(
    (a, b) =>
      b.date.slice(0, 10).localeCompare(a.date.slice(0, 10)) ||
      Number(isLoanReturn(a)) - Number(isLoanReturn(b)),
  )

/** What the change of club cost: the price, a loan, or nothing at all. */
export function transferPriceText(record: TransferRecord): string {
  if (isLoanReturn(record)) return t('player.transfers.loanReturn')
  const { type, fee, fromClubId, toClubId } = record
  if (fee <= 0) return t(`player.transfers.${type === 'loan' ? 'loan' : 'free'}`)
  const price = formatOriginalMoney(fee, currencyOfDeal(toClubId, fromClubId))
  return type === 'loan' ? t('player.transfers.paidLoan', { price }) : price
}
