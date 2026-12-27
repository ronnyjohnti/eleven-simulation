import { useI18n } from 'vue-i18n'
import type { StaffMember } from '@eleven/shared-types'
import { getStaffEffects } from '@eleven/simulation-engine'
import { formatEffect } from '@/utils/formatters'

/** Explains in one line what a member of the staff brings to the club. */
export function useStaffEffectText() {
  const { t, locale } = useI18n()

  return (member: StaffMember): string => {
    const effects = getStaffEffects([member])
    const key = `staff.effects.${member.role}`
    const effect = (factor: number) => ({ value: formatEffect(factor, locale.value) })
    switch (member.role) {
      case 'assistant':
        return t(key, effect(effects.outfieldGrowth))
      case 'goalkeeper_coach':
        return t(key, effect(effects.keeperGrowth))
      case 'fitness':
        return t(key, effect(effects.trainingFatigue))
      case 'doctor':
        return t(key, { value: `${Math.round(effects.earlyRecovery * 100)}%` })
      case 'scout':
        return t(key, { ability: effects.judgingAbility, potential: effects.judgingPotential })
      case 'head_coach':
        return t(key)
    }
  }
}
