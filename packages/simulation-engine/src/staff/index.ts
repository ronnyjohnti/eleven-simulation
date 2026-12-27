import type { Club, StaffAttributes, StaffMember, StaffRole } from '@eleven/shared-types'
import { addCareerMonths, daysBetweenCareerDates, hashSeed, toCareerDateKey } from '../transfer/dates'
import { LocalizedError, localized } from '../utils/localized'
import { SeededRandom } from '../utils/rng'
import { getYouthOrigin } from '../youth/names'

export type HireableRole = Exclude<StaffRole, 'head_coach'>

/** The head coach is the manager, so nobody is hired for it. */
export const HIREABLE_ROLES: HireableRole[] = [
  'assistant',
  'goalkeeper_coach',
  'fitness',
  'doctor',
  'scout',
]

/** What each role is judged by. */
const ROLE_SKILLS: Record<StaffRole, (keyof StaffAttributes)[]> = {
  head_coach: ['tactical', 'motivating'],
  assistant: ['tactical', 'technical'],
  goalkeeper_coach: ['technical', 'motivating'],
  fitness: ['physiotherapy', 'motivating'],
  doctor: ['physiotherapy'],
  scout: ['judgingPlayerAbility', 'judgingPlayerPotential'],
}

/** Effects of somebody with 100 in the role; the others are worth their share of it. */
const MAX_OUTFIELD_GROWTH = 0.08
const MAX_KEEPER_GROWTH = 0.12
const MAX_FATIGUE_CUT = 0.35
const MAX_EARLY_RECOVERY = 0.5
/** How well the club sees players without a scout. */
const SCOUTING_WITHOUT_SCOUT = 35

const CANDIDATES_PER_ROLE = 3
const CONTRACT_MONTHS = [12, 24, 36]
const WAGE_PER_SQUARED_SKILL = 5
const RENEWAL_RAISE = 1.1
const RENEWAL_MONTHS = 12
const RENEWAL_WINDOW_DAYS = 183
const SEVERANCE_WEEKS = 12

export interface StaffEffects {
  /** Multiplier of the growth of outfield players. */
  outfieldGrowth: number
  /** Multiplier of the growth of goalkeepers. */
  keeperGrowth: number
  /** Multiplier of the fitness lost in training. */
  trainingFatigue: number
  /** Chance, each week, of an injured player missing one match less. */
  earlyRecovery: number
  judgingAbility: number
  judgingPotential: number
}

export const NO_STAFF_EFFECTS: StaffEffects = {
  outfieldGrowth: 1,
  keeperGrowth: 1,
  trainingFatigue: 1,
  earlyRecovery: 0,
  judgingAbility: SCOUTING_WITHOUT_SCOUT,
  judgingPotential: SCOUTING_WITHOUT_SCOUT,
}

export function getRoleSkills(role: StaffRole): (keyof StaffAttributes)[] {
  return ROLE_SKILLS[role]
}

/** 0-100, from the attributes that matter in the member's role. */
export function getStaffSkill({ role, attributes }: Pick<StaffMember, 'role' | 'attributes'>): number {
  const skills = ROLE_SKILLS[role]
  return skills.reduce((sum, key) => sum + attributes[key], 0) / skills.length
}

/** Only the best of each role counts. */
export function getBestInRole<T extends StaffMember>(staff: T[], role: StaffRole): T | undefined {
  return staff
    .filter((member) => member.role === role)
    .sort((a, b) => getStaffSkill(b) - getStaffSkill(a))[0]
}

export function getStaffEffects(staff: StaffMember[]): StaffEffects {
  const share = (role: StaffRole) => {
    const best = getBestInRole(staff, role)
    return best ? getStaffSkill(best) / 100 : 0
  }
  const scout = getBestInRole(staff, 'scout')?.attributes
  return {
    outfieldGrowth: 1 + MAX_OUTFIELD_GROWTH * share('assistant'),
    keeperGrowth: 1 + MAX_KEEPER_GROWTH * share('goalkeeper_coach'),
    trainingFatigue: 1 - MAX_FATIGUE_CUT * share('fitness'),
    earlyRecovery: MAX_EARLY_RECOVERY * share('doctor'),
    judgingAbility: Math.max(SCOUTING_WITHOUT_SCOUT, scout?.judgingPlayerAbility ?? 0),
    judgingPotential: Math.max(SCOUTING_WITHOUT_SCOUT, scout?.judgingPlayerPotential ?? 0),
  }
}

export function getStaffWages(staff: StaffMember[]): number {
  return staff.reduce((sum, member) => sum + member.salary, 0)
}

function askedWage(skill: number): number {
  return Math.round((skill ** 2 * WAGE_PER_SQUARED_SKILL) / 100) * 100
}

/** Who is available for a role this month; bigger clubs attract better people. */
export function generateStaffCandidates(
  club: Pick<Club, 'id' | 'reputation' | 'countryCode'>,
  role: HireableRole,
  saveId: string,
  currentDate: string,
): StaffMember[] {
  const date = toCareerDateKey(currentDate)
  const month = date.slice(0, 7)
  const { first, last } = getYouthOrigin(club.countryCode).names
  return Array.from({ length: CANDIDATES_PER_ROLE }, (_, index) => {
    const id = `staff_${club.id}_${role}_${month}_${index}`
    const rng = new SeededRandom(hashSeed(`${saveId}:${id}`))
    const pick = <T>(list: T[]) => list[rng.nextInt(0, list.length - 1)]!
    const level = 25 + club.reputation * 0.5 + rng.nextInt(-14, 14)
    const attribute = (key: keyof StaffAttributes) => {
      const value = ROLE_SKILLS[role].includes(key) ? level : level - 25
      return Math.max(5, Math.min(95, Math.round(value + rng.nextInt(-8, 8))))
    }
    const attributes: StaffAttributes = {
      tactical: attribute('tactical'),
      technical: attribute('technical'),
      motivating: attribute('motivating'),
      physiotherapy: attribute('physiotherapy'),
      judgingPlayerAbility: attribute('judgingPlayerAbility'),
      judgingPlayerPotential: attribute('judgingPlayerPotential'),
    }
    return {
      id,
      name: `${pick(first)} ${pick(last)}`,
      role,
      attributes,
      salary: askedWage(getStaffSkill({ role, attributes })),
      contractUntil: addCareerMonths(date, pick(CONTRACT_MONTHS)),
    }
  })
}

/** Another year, for a raise; only when the contract is close to its end. */
export function canRenewStaff(member: StaffMember, currentDate: string): boolean {
  return daysBetweenCareerDates(currentDate, member.contractUntil) <= RENEWAL_WINDOW_DAYS
}

export function getStaffRenewal(member: StaffMember): Pick<StaffMember, 'salary' | 'contractUntil'> {
  return {
    salary: Math.round((member.salary * RENEWAL_RAISE) / 100) * 100,
    contractUntil: addCareerMonths(member.contractUntil, RENEWAL_MONTHS),
  }
}

/** What is owed to who leaves before the end: the weeks left, up to a limit. */
export function getStaffSeverance(member: StaffMember, currentDate: string): number {
  const weeks = Math.ceil(daysBetweenCareerDates(currentDate, member.contractUntil) / 7)
  return Math.round(member.salary * Math.max(0, Math.min(SEVERANCE_WEEKS, weeks)))
}

/** The severance leaves the balance and is written in the books of the club. */
export function payStaffSeverance(club: Club, member: StaffMember, currentDate: string): Club {
  const amount = getStaffSeverance(member, currentDate)
  if (amount === 0) return club
  if (club.finances.balance < amount) {
    throw new LocalizedError(localized('errors.severanceBalance'))
  }
  return {
    ...club,
    finances: {
      ...club.finances,
      balance: club.finances.balance - amount,
      expenses: [
        ...club.finances.expenses,
        {
          amount,
          category: 'staff',
          text: localized('finances.entries.severance', { name: member.name }),
          date: toCareerDateKey(currentDate),
        },
      ],
    },
  }
}
