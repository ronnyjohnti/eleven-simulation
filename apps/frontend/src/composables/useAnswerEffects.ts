import type { InboxOption } from '@eleven/shared-types'
import { withBoardOpinion } from '@eleven/simulation-engine'
import playersRepo from '@/db/repositories/playersRepo'
import { useSaveStore } from '@/stores/useSaveStore'

type AnswerEffects = Pick<InboxOption, 'moraleDelta' | 'boardConfidenceDelta' | 'playerId'>

/** What the words of the manager do to one player or the whole squad, and to the board. */
export function useAnswerEffects() {
  const saveStore = useSaveStore()

  async function reachBoard(delta: number | undefined): Promise<void> {
    const save = saveStore.currentSave
    if (!delta || !save || save.manager?.dismissal) return
    await saveStore.updateManager(withBoardOpinion(save.manager ?? {}, save.playerClubId, delta))
  }

  async function applyAnswer(answer: AnswerEffects): Promise<void> {
    const { moraleDelta, playerId } = answer
    const clubId = saveStore.currentSave?.playerClubId
    if (moraleDelta && clubId) {
      const player = playerId ? await playersRepo.getById(playerId) : undefined
      const listeners = playerId ? (player ? [player] : []) : await playersRepo.getByClubId(clubId)
      await Promise.all(
        listeners.map(({ id, morale }) =>
          playersRepo.update(id, {
            morale: Math.max(0, Math.min(100, (morale ?? 70) + moraleDelta)),
          }),
        ),
      )
    }
    await reachBoard(answer.boardConfidenceDelta)
  }

  return { applyAnswer, reachBoard }
}
