import { describe, expect, it } from 'vitest'
import type { TransferRecord } from '@eleven/shared-types'
import { newestTransfersFirst, transferPriceText } from './transferRecords'

const record = (fields: Partial<TransferRecord>): TransferRecord => ({
  id: 'transfer_1',
  playerId: 'p',
  fromClubId: 'a',
  toClubId: 'b',
  type: 'permanent',
  fee: 0,
  date: '2025-01-10',
  ...fields,
})

describe('transfers of a player', () => {
  it('say the price, or that there was none', () => {
    expect(transferPriceText(record({ fee: 2_000_000 }))).toBe('€ 2.0M')
    expect(transferPriceText(record({ fromClubId: '' }))).toBe('Livre')
    expect(transferPriceText(record({ type: 'loan' }))).toBe('Empréstimo')
    expect(transferPriceText(record({ type: 'loan', fee: 500_000 }))).toBe('Empréstimo • € 500k')
    expect(transferPriceText(record({ id: 'loan_return_p', type: 'loan' }))).toBe(
      'Fim do empréstimo',
    )
  })

  it('come from the newest, with the return of a loan before the sale of the same day', () => {
    const old = record({ id: 'old', date: '2024-07-01' })
    const back = record({ id: 'loan_return_p', type: 'loan' })
    const sale = record({ id: 'sale', date: '2025-01-10T00:00:00.000Z' })
    expect(newestTransfersFirst([old, back, sale]).map(({ id }) => id)).toEqual([
      'sale',
      'loan_return_p',
      'old',
    ])
  })
})
