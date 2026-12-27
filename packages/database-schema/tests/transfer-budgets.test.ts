import { describe, expect, it } from 'vitest'
import {
  BRAZIL_SERIE_A_CLUBS,
  BRAZIL_SERIE_B_CLUBS,
  FOREIGN_CLUBS,
  getRealTransferBudget,
  withRealTransferBudget,
} from '../src/index'

describe('real transfer budgets', () => {
  it('gives every seed club its own budget', () => {
    const missing = [...BRAZIL_SERIE_A_CLUBS, ...BRAZIL_SERIE_B_CLUBS, ...FOREIGN_CLUBS]
      .map((club) => club.id)
      .filter((id) => !getRealTransferBudget(id))
    expect(missing).toEqual([])
  })

  it('follows what the clubs really spend, not their reputation', () => {
    const order = ['liverpool', 'flamengo', 'cruzeiro', 'mirassol', 'corinthians', 'chapecoense']
    const budgets = order.map((id) => getRealTransferBudget(id)!)
    expect(budgets).toEqual([...budgets].sort((a, b) => b - a))
  })

  it('is the real spending in euros, with room for a signing in every club', () => {
    expect(getRealTransferBudget('flamengo')).toBe(56_400_000)
    expect(getRealTransferBudget('chapecoense')).toBe(1_000_000)
  })

  it('replaces the old defaults, with the money to use the budget, and keeps an edited one', () => {
    const update = (transferBudget: number, id = 'flamengo') =>
      withRealTransferBudget({ id, reputation: 95, finances: { balance: 9_000_000, transferBudget } })
        .finances
    const updated = { transferBudget: 56_400_000 }
    expect(update(950_000)).toEqual({ ...updated, balance: 64_450_000 })
    expect(update(5_700_000)).toEqual({ ...updated, balance: 59_700_000 })
    expect(update(20_000_000)).toEqual({ ...updated, balance: 45_400_000 })
    expect(update(56_400_000)).toEqual({ ...updated, balance: 9_000_000 })
    expect(update(123_456)).toEqual({ transferBudget: 123_456, balance: 9_000_000 })
    expect(update(950_000, 'custom')).toEqual({ transferBudget: 950_000, balance: 9_000_000 })
  })
})
