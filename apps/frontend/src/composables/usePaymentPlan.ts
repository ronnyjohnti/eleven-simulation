import { computed, ref, watch, type Ref } from 'vue'
import type { TransferInstallment } from '@eleven/shared-types'
import { addCareerMonths, toCareerDateKey } from '@eleven/simulation-engine'
import { roundingTolerance, settleRounding } from '@/utils/paymentRounding'
import { generateUuid } from '@/utils/uuid'

const DEFAULT_DOWNPAYMENT_SHARE = 0.6
const MONTHS_BETWEEN_INSTALLMENTS = 6

/** Down payment plus instalments of a transfer fee. Without instalments, the fee is paid at once. */
export function usePaymentPlan(fee: Ref<number>, currentDate: () => string) {
  /** What the manager wants to pay at once: a change of the fee only moves the instalments. */
  const chosen = ref(fee.value)
  const downpayment = computed(() => Math.min(chosen.value, fee.value))
  const rows = ref<TransferInstallment[]>([])
  /** Instalments that a fee below the down payment left without use, for when it rises again. */
  let parked: TransferInstallment[] = []

  const remainder = computed(() => Math.max(0, fee.value - downpayment.value))
  /** What the instalments still need to cover; it is negative when they exceed the fee. */
  const missingAmount = computed(
    () => fee.value - downpayment.value - rows.value.reduce((sum, row) => sum + row.amount, 0),
  )
  const isBalanced = computed(
    () =>
      Math.abs(missingAmount.value) <= roundingTolerance(rows.value.length) &&
      downpayment.value >= 0 &&
      rows.value.every((row) => row.amount > 0 && Boolean(row.dueDate)),
  )

  function splitRemainder(): void {
    const count = rows.value.length
    if (count === 0) return
    const part = Math.floor(remainder.value / count)
    rows.value.forEach((row, index) => {
      row.amount = index === count - 1 ? remainder.value - part * (count - 1) : part
    })
  }

  function fitRows(): void {
    if (remainder.value === 0) {
      if (rows.value.length > 0) parked = rows.value
      rows.value = []
    } else if (rows.value.length > 0) splitRemainder()
    else if (parked.length > 0) {
      rows.value = parked
      parked = []
      splitRemainder()
    } else addRow()
  }
  watch(fee, fitRows, { flush: 'sync' })

  function addRow(): void {
    rows.value.push({
      id: `inst_${generateUuid()}`,
      amount: 0,
      dueDate: addCareerMonths(
        currentDate(),
        (rows.value.length + 1) * MONTHS_BETWEEN_INSTALLMENTS,
      ),
    })
    if (remainder.value === 0) chosen.value = Math.round(fee.value * DEFAULT_DOWNPAYMENT_SHARE)
    splitRemainder()
  }

  function removeRow(index: number): void {
    rows.value.splice(index, 1)
    if (rows.value.length === 0) chosen.value = fee.value
    splitRemainder()
  }

  function setDownpayment(value: number): void {
    chosen.value = Math.min(fee.value, Math.max(0, Math.round(value) || 0))
    fitRows()
  }

  /** Every payment, the down payment included, so that it adds up to the fee. */
  function toSchedule(): TransferInstallment[] {
    if (rows.value.length === 0) return []
    const installments = [...rows.value]
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      .map((row) => ({ ...row }))
    if (downpayment.value <= 0) return settleRounding(installments, fee.value)
    const payments = [
      {
        id: `inst_${generateUuid()}`,
        amount: downpayment.value,
        dueDate: toCareerDateKey(currentDate()),
      },
      ...installments,
    ]
    return settleRounding(payments, fee.value)
  }

  return {
    downpayment,
    rows,
    remainder,
    missingAmount,
    isBalanced,
    addRow,
    removeRow,
    setDownpayment,
    toSchedule,
  }
}
