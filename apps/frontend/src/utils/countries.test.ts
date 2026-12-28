import { describe, expect, it } from 'vitest'
import { COUNTRIES, continentOf, countryIso2, countryName } from './countries'
import { searchOptions } from './searchOptions'
import { weekInterval } from './cupTemplates'

const nameOf = (country: string) => countryName(country, 'pt-BR', (nation) => `nation ${nation}`)

describe('countries', () => {
  it('knows the same country by two or three letters', () => {
    expect(countryIso2('BRA')).toBe(countryIso2('BR'))
    expect(countryIso2('ENG')).toBe('gb-eng')
    expect(continentOf('AUS')).toBe('asia')
    expect(continentOf('')).toBeUndefined()
  })

  it('offers each country once, and all of them have a name and a continent', () => {
    const iso2 = COUNTRIES.map(countryIso2)
    expect(new Set(iso2).size).toBe(COUNTRIES.length)
    expect(COUNTRIES.filter((country) => !continentOf(country))).toEqual([])
    expect(COUNTRIES.filter((country) => nameOf(country) === country)).toEqual([])
  })
})

describe('search selector', () => {
  const options = [
    { id: 'bahia', name: 'Bahia' },
    { id: 'red-bull-bragantino', name: 'Red Bull Bragantino' },
    { id: 'ceara', name: 'Ceará' },
    { id: 'CE', name: 'Outro' },
  ]
  const search = (text: string) => searchOptions(options, text).map(({ id }) => id)

  it('finds by name or id, without accents, the best match first', () => {
    expect(search('bragan')).toEqual(['red-bull-bragantino'])
    expect(search('ceara')).toEqual(['ceara'])
    expect(search('ce')).toEqual(['CE', 'ceara'])
    expect(search('')).toHaveLength(4)
  })
})

describe('weeks of the matchdays', () => {
  it('says the interval only when it is always the same', () => {
    expect(weekInterval([4, 6, 8])).toBe(2)
    expect(weekInterval([4])).toBe(1)
    expect(weekInterval([9, 10, 12])).toBeNull()
  })
})
