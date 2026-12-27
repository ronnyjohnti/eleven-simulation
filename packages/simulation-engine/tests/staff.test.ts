import { describe, expect, it } from 'vitest'
import type { Club, StaffMember, StaffRole } from '@eleven/shared-types'
import { planStaffContracts } from '../src/staff/contracts'
import {
  HIREABLE_ROLES,
  NO_STAFF_EFFECTS,
  canRenewStaff,
  generateStaffCandidates,
  getStaffEffects,
  getStaffRenewal,
  getStaffSeverance,
  getStaffSkill,
  payStaffSeverance,
} from '../src/staff'

const member = (role: StaffRole, skill: number, contractUntil = '2026-12-31'): StaffMember => ({
  id: `${role}-${skill}`,
  name: 'Ana Lima',
  role,
  attributes: {
    tactical: skill,
    technical: skill,
    motivating: skill,
    physiotherapy: skill,
    judgingPlayerAbility: skill,
    judgingPlayerPotential: skill,
  },
  salary: 10_000,
  contractUntil,
})
const club = (reputation: number) =>
  ({ id: 'club', reputation, countryCode: 'BRA', finances: { balance: 200_000, expenses: [] as unknown[] } }) as Club

describe('staff', () => {
  it('changes nothing without staff, and only the best of each role counts', () => {
    expect(getStaffEffects([])).toEqual(NO_STAFF_EFFECTS)
    const best = getStaffEffects([member('assistant', 80)])
    expect(getStaffEffects([member('assistant', 40), member('assistant', 80)])).toEqual(best)
    expect(best.outfieldGrowth).toBeGreaterThan(1)
    expect(best.outfieldGrowth).toBeLessThan(1.1)
    expect(best.keeperGrowth).toBe(1)
  })

  it('never makes a club worse for hiring somebody weak', () => {
    const effects = getStaffEffects(HIREABLE_ROLES.map((role) => member(role, 5)))
    expect(effects.judgingAbility).toBe(NO_STAFF_EFFECTS.judgingAbility)
    expect(effects.outfieldGrowth).toBeGreaterThanOrEqual(1)
    expect(effects.trainingFatigue).toBeLessThanOrEqual(1)
  })

  it('offers the same candidates all month, better and dearer in bigger clubs', () => {
    const candidates = (reputation: number, date = '2026-03-05') =>
      HIREABLE_ROLES.flatMap((role) => generateStaffCandidates(club(reputation), role, 'save', date))
    expect(candidates(80)).toEqual(candidates(80).map((item) => ({ ...item })))
    expect(candidates(80, '2026-03-26').map(({ name }) => name)).toEqual(
      candidates(80).map(({ name }) => name),
    )
    expect(candidates(80, '2026-04-02').map(({ id }) => id)).not.toEqual(
      candidates(80).map(({ id }) => id),
    )
    const mean = (list: StaffMember[], of: (item: StaffMember) => number) =>
      list.reduce((sum, item) => sum + of(item), 0) / list.length
    expect(mean(candidates(85), getStaffSkill)).toBeGreaterThan(mean(candidates(40), getStaffSkill))
    expect(mean(candidates(85), (item) => item.salary)).toBeGreaterThan(
      mean(candidates(40), (item) => item.salary),
    )
  })

  it('renews only close to the end of the contract, for a raise', () => {
    expect(canRenewStaff(member('scout', 60), '2026-01-10')).toBe(false)
    expect(canRenewStaff(member('scout', 60), '2026-09-01')).toBe(true)
    expect(getStaffRenewal(member('scout', 60))).toEqual({
      salary: 11_000,
      contractUntil: '2027-12-31',
    })
  })

  it('charges the weeks left of the contract, up to twelve', () => {
    expect(getStaffSeverance(member('doctor', 60), '2026-01-10')).toBe(120_000)
    expect(getStaffSeverance(member('doctor', 60), '2026-12-17')).toBe(20_000)
    expect(getStaffSeverance(member('doctor', 60), '2027-02-01')).toBe(0)
    const paid = payStaffSeverance(club(70), member('doctor', 60), '2026-01-10')
    expect(paid.finances.balance).toBe(80_000)
    expect(paid.finances.expenses).toMatchObject([{ amount: 120_000, category: 'staff' }])
    expect(() => payStaffSeverance(paid, member('doctor', 60), '2026-01-10')).toThrow()
  })

  it('warns once before the contract ends and then lets the member go', () => {
    const doctor = member('doctor', 60, '2026-06-30')
    const weeks = ['2026-05-20', '2026-05-27', '2026-06-03', '2026-06-10', '2026-06-17', '2026-06-24']
    const plans = weeks.map((date) => planStaffContracts([doctor], 'club', date))
    expect(plans.flatMap(({ messages }) => messages)).toHaveLength(1)
    expect(plans.flatMap(({ leavingIds }) => leavingIds)).toEqual([])
    expect(planStaffContracts([doctor], 'club', '2026-07-01')).toMatchObject({
      leavingIds: [doctor.id],
      messages: [{ text: { title: { key: 'news.staffLeft.title' } } }],
    })
  })
})
