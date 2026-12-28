import { computed, type Ref } from 'vue'
import type { Player, SquadAction } from '@eleven/shared-types'
import playersRepo from '@/db/repositories/playersRepo'
import { useSaveStore } from '@/stores/useSaveStore'

const GAIN = 5

/** What each action changes in a player, or nothing when it does not help. */
const EFFECTS: Record<SquadAction, (player: Player) => Partial<Player> | null> = {
  rest: ({ fitness }) => ({ fitness: Math.min(100, Math.round(fitness + GAIN)) }),
  meeting: ({ morale }) => ({ morale: Math.min(100, Math.round(morale + GAIN)) }),
  medical: ({ injuryMatchesRemaining: matches = 0 }) =>
    matches > 1 ? { injuryMatchesRemaining: matches - 1 } : null,
}

/** Actions for the whole squad. Each one works once a week. */
export function useSquadActions(players: Ref<Player[]>) {
  const saveStore = useSaveStore()
  const used = computed(() => {
    const save = saveStore.currentSave
    return (Object.keys(EFFECTS) as SquadAction[]).filter(
      (action) => save?.manager?.squadActions?.[action] === save?.currentDate,
    )
  })

  async function apply(action: SquadAction): Promise<void> {
    const save = saveStore.currentSave
    if (!save || used.value.includes(action)) return
    await saveStore.updateManager({
      squadActions: { ...save.manager?.squadActions, [action]: save.currentDate },
    })
    for (const player of players.value) {
      const changes = EFFECTS[action](player)
      if (!changes) continue
      await playersRepo.update(player.id, changes)
      Object.assign(player, changes)
    }
  }
  return { used, apply }
}
