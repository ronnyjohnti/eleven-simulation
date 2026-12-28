import { computed, ref, watch, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Competition, Match } from '@eleven/shared-types'
import { getCupStage, tieWinnerId } from '@eleven/simulation-engine'
import matchesRepo from '@/db/repositories/matchesRepo'
import { useLiveMatchStore } from '@/stores/useLiveMatchStore'

interface CupMatchState {
  match: Ref<Match | null>
  competition: Ref<Competition | undefined>
  isLiveMatch: Ref<boolean>
  matchFinished: Ref<boolean>
  hasExtraTime: Ref<boolean>
  homeGoals: Ref<number>
  awayGoals: Ref<number>
  clubName: (clubId: string) => string
}

/** What a cup match has beyond the 90 minutes: the first leg, extra time, the penalties and who goes through. */
export function useCupDecision(state: CupMatchState) {
  const { t } = useI18n()
  const liveMatch = useLiveMatchStore()
  const firstLeg = ref<Match>()
  /** The match with its final result, which is known only once it is saved. */
  const settled = ref<Match>()
  const shootoutRevealed = ref(false)

  watch(
    () => state.match.value?.id,
    async () => {
      const id = state.match.value?.firstLegId
      firstLeg.value = id ? await matchesRepo.getById(id) : undefined
    },
  )
  watch(state.matchFinished, async (finished) => {
    if (!finished) return
    settled.value = state.isLiveMatch.value
      ? await liveMatch.savedMatch()
      : (state.match.value ?? undefined)
  })

  const shootout = computed(() => settled.value?.result?.penalties)
  const penalties = computed(() => (shootoutRevealed.value ? shootout.value : undefined))

  const aggregateText = computed(() => {
    const first = firstLeg.value?.result
    return first
      ? t('match.aggregate', {
          home: state.homeGoals.value + first.awayGoals,
          away: state.awayGoals.value + first.homeGoals,
        })
      : ''
  })

  const penaltyText = computed(() =>
    penalties.value
      ? t('match.penaltyResult', { home: penalties.value.home, away: penalties.value.away })
      : '',
  )

  const qualifiedText = computed(() => {
    const cup = state.competition.value
    if (!settled.value || cup?.type !== 'cup' || (shootout.value && !penalties.value)) return ''
    const winner = tieWinnerId(settled.value, firstLeg.value)
    if (!winner) return ''
    const isFinal = getCupStage(cup, settled.value.round) === 'final'
    return t(isFinal ? 'match.cupWinner' : 'match.qualified', { club: state.clubName(winner) })
  })

  /** Lines under the score. */
  const decisionLines = computed(() =>
    [
      state.hasExtraTime.value && state.matchFinished.value ? t('match.afterExtraTime') : '',
      aggregateText.value,
      penaltyText.value,
      qualifiedText.value,
    ].filter(Boolean),
  )

  return { shootout, shootoutRevealed, penalties, decisionLines }
}
