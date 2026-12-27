import { describe, expect, it } from 'vitest'
import { toDayMonth, toMonthDay } from './monthDay'

describe('days of a season', () => {
  it('are kept by month and shown by day', () => {
    expect(toMonthDay('1/7')).toBe('07-01')
    expect(toMonthDay('24/05')).toBe('05-24')
    expect(toDayMonth('05-24')).toBe('24/05')
    expect(toDayMonth(undefined)).toBe('')
  })

  it('must exist in every year', () => {
    for (const text of ['31/04', '29/02', '10/13', '0/5', 'maio', '']) {
      expect(toMonthDay(text)).toBeNull()
    }
  })
})
