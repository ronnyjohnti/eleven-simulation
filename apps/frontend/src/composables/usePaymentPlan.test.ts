import { describe, expect, it } from 'vitest'
import { ref } from 'vue'
import { validatePaymentSchedule } from '@eleven/simulation-engine'
import { usePaymentPlan } from './usePaymentPlan'

const TODAY = '2025-01-08T00:00:00.000Z'

describe('payment plan', () => {
  it('pays at once until an instalment is added', () => {
    const plan = usePaymentPlan(ref(10_000_000), () => TODAY)
    expect(plan.downpayment.value).toBe(10_000_000)
    expect(plan.toSchedule()).toEqual([])
  })

  it('always produces a schedule the engine accepts', () => {
    const fee = ref(10_000_001)
    const plan = usePaymentPlan(fee, () => TODAY)
    const isAccepted = () =>
      plan.isBalanced.value && validatePaymentSchedule(plan.toSchedule(), fee.value, TODAY).valid

    plan.addRow()
    plan.addRow()
    plan.addRow()
    expect(plan.toSchedule()).toHaveLength(4)
    expect(isAccepted()).toBe(true)

    plan.setDownpayment(1_000_000)
    expect(isAccepted()).toBe(true)
    plan.setDownpayment(0)
    expect(plan.toSchedule()).toHaveLength(3)
    expect(isAccepted()).toBe(true)

    fee.value = 7_777_777
    plan.useDefaultDownpayment()
    expect(isAccepted()).toBe(true)
    plan.removeRow(0)
    expect(isAccepted()).toBe(true)

    plan.rows.value[0]!.amount += 500
    expect(plan.missingAmount.value).toBe(-500)
    expect(plan.isBalanced.value).toBe(false)
  })
})
