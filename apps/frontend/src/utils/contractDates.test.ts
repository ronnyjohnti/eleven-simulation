import { describe, expect, it } from 'vitest'
import { isContractLengthValid } from '@eleven/simulation-engine'
import { contractEnds, endOfMonthAfter, monthsBetween } from './contractDates'

describe('end of a contract by the month', () => {
  it('ends on the last day of the month', () => {
    expect(endOfMonthAfter('2026-11-15T00:00:00.000Z', 3)).toBe('2027-02-28')
    expect(monthsBetween('2026-11-15', '2027-02-28')).toBe(3)
  })

  it('only offers months the engine accepts', () => {
    const start = '2026-08-31'
    const ends = contractEnds(start)
    expect([ends[0], ends.at(-1)]).toEqual(['2027-02-28', '2031-08-31'])
    expect(ends.every((until) => isContractLengthValid(start, until))).toBe(true)
  })
})
