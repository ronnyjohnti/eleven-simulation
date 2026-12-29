import { afterEach, describe, expect, it } from 'vitest'
import { forgetScreenStates } from './useScreenState'
import { useTableSort } from './useTableSort'

const ROWS = [
  { name: 'Bruno', club: '', age: 30 },
  { name: 'Ana', club: 'Santos', age: 20 },
  { name: 'Caio', club: 'Bahia', age: 25 },
]
const table = (remember?: string) =>
  useTableSort(
    () => ROWS,
    { name: (row) => row.name, club: (row) => row.club, age: (row) => row.age },
    { initial: { key: 'age', order: 'desc' }, ...(remember ? { remember } : {}) },
  )
const names = ({ sorted }: ReturnType<typeof table>) => sorted.value.map(({ name }) => name)

describe('useTableSort', () => {
  afterEach(forgetScreenStates)

  it('starts numbers from the greatest and texts from A, and turns around on a second click', () => {
    const list = table()
    expect(names(list)).toEqual(['Bruno', 'Caio', 'Ana'])
    list.sortBy('age')
    expect(names(list)).toEqual(['Ana', 'Caio', 'Bruno'])
    list.sortBy('name')
    expect(names(list)).toEqual(['Ana', 'Bruno', 'Caio'])
  })

  it('keeps the empty texts at the end either way', () => {
    const list = table()
    list.sortBy('club')
    expect(names(list)).toEqual(['Caio', 'Ana', 'Bruno'])
    list.sortBy('club')
    expect(names(list)).toEqual(['Ana', 'Caio', 'Bruno'])
  })

  it('remembers the order of a named table until the career is closed', () => {
    table('players').sortBy('name')
    expect(names(table('players'))).toEqual(['Ana', 'Bruno', 'Caio'])
    expect(names(table('others'))).toEqual(['Bruno', 'Caio', 'Ana'])
    forgetScreenStates()
    expect(names(table('players'))).toEqual(['Bruno', 'Caio', 'Ana'])
  })
})
