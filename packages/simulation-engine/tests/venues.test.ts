import { describe, expect, it } from 'vitest'
import type { Club, Competition, Venue } from '@eleven/shared-types'
import {
  calculateWeeklyFinances,
  interestedTenants,
  mayUseVenue,
  titleTypeOf,
  upgradeStadium,
  withOwnVenues,
  withVenues,
} from '../src'
import { dealPayments } from '../src/finance/prizes'

const club = (id: string, stadium: string, extra: Partial<Club> = {}): Club => ({
  id,
  name: id,
  shortName: id,
  countryCode: 'BRA',
  gender: 'male',
  reputation: 70,
  finances: {
    balance: 1e9,
    weeklyWage: 0,
    transferBudget: 0,
    revenues: [],
    expenses: [],
    sponsors: [],
    debts: [],
    broadcastIncome: 0,
  },
  stadium: { name: stadium, capacity: 52_000 },
  tactics: { formation: '4-3-3', style: 'balanced', instructions: [], lineup: [], substitutes: [] },
  aiProfile: { type: 'neutral', spendingAggression: 1, youthFocus: 1, tacticalPreference: 'balanced' },
  staffIds: [],
  playerIds: [],
  youthAcademy: { level: 1 },
  ...extra,
})
const weekOf = (item: Club) =>
  calculateWeeklyFinances(item, [], { date: '2026-01-04' }).breakdown

describe('stadiums', () => {
  it('are taken from the clubs, and the shared ones belong to the city', () => {
    const { clubs, venues } = withOwnVenues([
      club('flamengo', 'Maracanã'),
      club('fluminense', 'Maracanã'),
      club('vasco', 'São Januário'),
      club('napoli', 'Maracanã', { countryCode: 'ITA' }),
    ])
    expect(venues.map(({ owner }) => owner)).toEqual([
      { type: 'public' },
      { type: 'club', clubId: 'vasco' },
      { type: 'club', clubId: 'napoli' },
    ])
    expect(clubs[0]!.stadiumId).toBe(clubs[1]!.stadiumId)
    expect(clubs[0]!.stadiumId).not.toBe(clubs[3]!.stadiumId)
  })

  it('charge upkeep to the owner and rent to the others, also for the ones not in use', () => {
    const venues: Venue[] = [
      { id: 'big', name: 'Big', capacity: 52_000, owner: { type: 'club', clubId: 'owner' } },
      { id: 'old', name: 'Old', capacity: 5_200, owner: { type: 'club', clubId: 'owner' } },
      { id: 'city', name: 'City', capacity: 10_000, owner: { type: 'public' }, yearlyRent: 520 },
    ]
    const [owner, tenant, public_] = withVenues(
      [
        club('owner', '', { stadiumId: 'big' }),
        club('tenant', '', { stadiumId: 'big' }),
        club('public', '', { stadiumId: 'city' }),
      ],
      venues,
    )
    const base = weekOf(withVenues([club('owner', '', { stadiumId: 'big' })], [venues[0]!])[0]!)
    expect(weekOf(owner!)).toMatchObject({ rentPaid: 0, rentReceived: 60_000 })
    expect(weekOf(owner!).maintenance - base.maintenance).toBeCloseTo(6_000)
    expect(weekOf(tenant!)).toMatchObject({ rentPaid: 60_000, rentReceived: 0 })
    expect(weekOf(public_!).rentPaid).toBe(10)
    expect(tenant!.stadium).toMatchObject({ name: 'Big', isRented: true })
    expect(() => upgradeStadium(tenant!, 1_000, '2026-01-04')).toThrow()
    expect(upgradeStadium(owner!, 1_000, '2026-01-04').stadium.capacity).toBe(53_000)
  })

  it('of a club are only for others when it says so', () => {
    const venue: Venue = { id: 'v', name: 'V', capacity: 1, owner: { type: 'club', clubId: 'a' } }
    expect(mayUseVenue(venue, 'a')).toBe(true)
    expect(mayUseVenue(venue, 'b')).toBe(false)
    expect(mayUseVenue({ ...venue, isForRent: true }, 'b')).toBe(true)
  })

  it('interest clubs that earn more there, and nobody when the rent is too high', () => {
    const small = club('small', 'Small', { stadiumId: 's' })
    small.stadium.capacity = 5_000
    const venue: Venue = {
      id: 'v',
      name: 'V',
      capacity: 40_000,
      countryCode: 'BRA',
      owner: { type: 'club', clubId: 'owner' },
      yearlyRent: 100_000,
    }
    expect(interestedTenants(venue, [small]).map((item) => item.club.id)).toEqual(['small'])
    expect(interestedTenants({ ...venue, yearlyRent: 1e9 }, [small])).toEqual([])
    expect(interestedTenants({ ...venue, countryCode: 'ARG' }, [small])).toEqual([])
  })
})

describe('competitions', () => {
  const competition = (type: 'league' | 'cup', country: string, rules: object) =>
    ({ type, country, name: 'C', clubIds: ['a', 'b'], rules }) as unknown as Competition

  it('say what kind of title they give', () => {
    expect(titleTypeOf(competition('league', 'BRA', {}))).toBe('national')
    expect(titleTypeOf(competition('cup', 'BRA', {}))).toBe('cup')
    expect(titleTypeOf(competition('cup', 'BRA', { states: ['SP'] }))).toBe('regional')
    expect(titleTypeOf(competition('league', 'BRA', { titleType: 'regional' }))).toBe('regional')
  })

  it('share the money of sponsors and television', () => {
    const deals = [
      { role: 'title', companyId: 'x', value: 100 },
      { role: 'partner', companyId: 'y', value: 20 },
      { role: 'tv', companyId: 'z', value: 40 },
    ]
    expect(
      dealPayments(competition('cup', 'BRA', { deals })).map(({ clubId, amount, category }) => [
        clubId,
        amount,
        category,
      ]),
    ).toEqual([
      ['a', 60, 'sponsorship'],
      ['b', 60, 'sponsorship'],
      ['a', 20, 'broadcast'],
      ['b', 20, 'broadcast'],
    ])
  })
})
