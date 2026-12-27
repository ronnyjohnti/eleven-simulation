import { describe, expect, it } from 'vitest'
import {
  BRAZIL_SERIE_A_CLUBS,
  BRAZIL_SERIE_B_CLUBS,
  FOREIGN_CLUBS,
  getRealTransferBudget,
  resolveTransferBudget,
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

  it('replaces the old default and keeps an edited budget', () => {
    const club = { id: 'flamengo', reputation: 95 }
    expect(resolveTransferBudget({ ...club, transferBudget: 950_000 })).toBe(5_700_000)
    expect(resolveTransferBudget({ ...club, transferBudget: 123_456 })).toBe(123_456)
    expect(resolveTransferBudget({ id: 'custom', reputation: 50, transferBudget: 500_000 })).toBe(
      500_000,
    )
  })
})
