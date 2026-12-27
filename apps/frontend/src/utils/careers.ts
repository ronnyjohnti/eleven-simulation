import type { Save } from '@eleven/shared-types'

export type CareerMode = Save['careerMode']

export const CAREER_MODES: Record<CareerMode, { label: string; description: string; icon: string }> =
  {
    manager: {
      label: 'newSave.careerManager',
      description: 'newSave.careerManagerDesc',
      icon: 'manage_accounts',
    },
    coach: {
      label: 'newSave.careerCoach',
      description: 'newSave.careerCoachDesc',
      icon: 'sports',
    },
    director: {
      label: 'newSave.careerDirector',
      description: 'newSave.careerDirectorDesc',
      icon: 'handshake',
    },
  }

/** The career played most recently comes first. */
export const byLastPlayed = (saves: Save[]): Save[] =>
  [...saves].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))

export const crestInitials = (name: string): string => name.slice(0, 3).toUpperCase()

/** Ignores case and accents, so "sao" finds "São Paulo". */
export const searchable = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
