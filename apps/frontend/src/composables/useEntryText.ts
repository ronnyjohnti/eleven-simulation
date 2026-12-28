import { useI18n } from 'vue-i18n'
import type { CupEntry } from '@eleven/shared-types'
import { entryText } from '@/utils/cupText'
import { usePatchEditorContext } from './usePatchEditor'

/** Describes who an entry brings to a phase, with the names of the open patch. */
export function useEntryText(): (entry: CupEntry) => string {
  const { t } = useI18n()
  const { leagues, cups } = usePatchEditorContext()
  const nameIn = (list: { id: string; name: string }[], id: string) =>
    list.find((item) => item.id === id)?.name ?? id
  return (entry) =>
    entryText(t, entry, {
      league: (id) => nameIn(leagues.value, id),
      cup: (id) => nameIn(cups.value, id),
    })
}
