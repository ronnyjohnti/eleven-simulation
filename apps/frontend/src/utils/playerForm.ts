import type { getPlayerForm } from '@eleven/simulation-engine'
import { i18n } from '@/i18n'

type PlayerForm = ReturnType<typeof getPlayerForm>

/** How much the player took part in the last matches of the club, and how well. */
export function recentFormText(form: PlayerForm, locale: string): string {
  const { t } = i18n.global
  const { matches, played, averageRating } = form
  if (averageRating === null) return t('player.recentFormNone', { matches })
  const rating = averageRating.toLocaleString(locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })
  return t('player.recentForm', { matches, played, rating })
}

export function formEffectText({ valueFactor }: PlayerForm): string {
  const percent = Math.round((valueFactor - 1) * 100)
  const sign = percent > 0 ? '+' : percent < 0 ? '−' : ''
  return i18n.global.t('player.formEffect', { value: `${sign}${Math.abs(percent)}%` })
}
