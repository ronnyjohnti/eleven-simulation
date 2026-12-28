import { computed } from 'vue'
import type { Player } from '@eleven/shared-types'
import { currencyOfCountry } from '@eleven/simulation-engine'
import { transferPlayer } from '@/services/patch-records'
import { usePatchEditorContext } from './usePatchEditor'

/** The currency in which the club of a player pays him, and how he moves to another one. */
export function usePlayerMoney(player: () => Player) {
  const { clubsById, players, touch } = usePatchEditorContext()
  const currency = computed(() =>
    currencyOfCountry(clubsById.value.get(player().clubId ?? '')?.countryCode),
  )
  function transfer(moving: Player, clubId: string | null) {
    transferPlayer(
      moving,
      clubId,
      players.value.filter((other) => other.clubId === clubId),
    )
    touch()
  }
  return { currency, transfer }
}
