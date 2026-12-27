import { describe, expect, it } from 'vitest'
import type { Save } from '@eleven/shared-types'
import { byLastPlayed, searchable } from './careers'

const save = (id: string, updatedAt: string) => ({ id, updatedAt }) as Save

describe('careers', () => {
  it('puts the career played last first, without changing the list', () => {
    const saves = [save('old', '2026-01-01T10:00:00.000Z'), save('new', '2026-03-01T10:00:00.000Z')]
    expect(byLastPlayed(saves).map(({ id }) => id)).toEqual(['new', 'old'])
    expect(saves[0]!.id).toBe('old')
  })

  it('finds names without accents or case', () => {
    expect(searchable('São Paulo')).toContain(searchable('SAO'))
  })
})
