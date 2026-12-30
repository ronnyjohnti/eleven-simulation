<template>
  <form class="flex flex-col gap-4" @submit.prevent="$emit('submit', signedTerms)">
    <p
      v-if="notice"
      class="p-3 rounded-lg bg-secondary/10 text-body-sm text-on-surface flex items-start gap-2"
    >
      <span class="material-symbols-outlined text-[18px] text-secondary">info</span>
      {{ notice }}
    </p>
    <PlayerTermsFields v-model="terms" :player="player" :start="start" :wage-hint="wageHint" />
    <label class="flex flex-col gap-1.5 text-xs text-on-surface-variant">
      {{ t('transfers.squadRole') }}
      <select
        v-model="terms.squadRole"
        class="bg-surface-container-high border border-outline-variant/40 rounded-lg px-2.5 py-2 text-sm text-on-surface"
      >
        <option value="crucial">{{ t('transfers.squadRoleCrucial') }}</option>
        <option value="important">{{ t('transfers.squadRoleImportant') }}</option>
        <option value="rotation">{{ t('transfers.squadRoleRotation') }}</option>
      </select>
    </label>
    <p
      role="status"
      class="p-3 rounded-lg border text-body-sm font-medium flex items-center gap-2"
      :class="
        answer.accepted
          ? 'bg-primary/10 border-primary/40 text-primary'
          : 'bg-error-container/20 border-error/40 text-error'
      "
    >
      <span class="material-symbols-outlined text-[18px]">
        {{ answer.accepted ? 'check_circle' : 'cancel' }}
      </span>
      {{ answer.accepted ? t('transfers.negotiation.termsAccepted') : refusal }}
    </p>
    <div class="flex flex-wrap items-center gap-3 pt-3 border-t border-outline-variant/60">
      <span v-if="demand !== undefined" class="text-body-sm text-on-surface-variant">
        {{ t('transfers.negotiation.freeAgentDemand', { value: formatMoney(toMonthlyWage(demand)) }) }}
      </span>
      <BaseButton variant="ghost" class="ml-auto" @click="$emit('close')">
        {{ t('common.cancel') }}
      </BaseButton>
      <BaseButton type="submit" :disabled="busy || !answer.accepted">
        {{ t(kind === 'preContract' ? 'transfers.preContract.sign' : 'transfers.submitContractTerms') }}
      </BaseButton>
    </div>
  </form>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Club, LocalizedText, Player } from '@eleven/shared-types'
import {
  clauseWageFactor,
  evaluateFreeAgentOffer,
  evaluatePlayerInterest,
  evaluatePreContract,
  getFreeAgentDemand,
  getPreContractDemand,
} from '@eleven/simulation-engine'
import BaseButton from '@/components/base/BaseButton.vue'
import { endOfMonthAfter } from '@/utils/contractDates'
import { formatGameDate, toMonthlyWage, translate } from '@/utils/gameText'
import { currencyOfClub, formatMoney, formatOriginalMoney } from '@/utils/money'
import type { ContractTerms } from '@/utils/transferTerms'
import PlayerTermsFields from './PlayerTermsFields.vue'

const FIRST_RAISE = 1.15
const FIRST_LENGTH_MONTHS = 36

/** The terms with the player, once there is no club left to convince. */
const props = defineProps<{
  /** After his club accepted, without a club, or for when his contract ends. */
  kind: 'transfer' | 'free' | 'preContract'
  player: Player
  buyer: Club
  currentClub?: Club | null
  currentDate: string
  /** Last day to agree, when the club gave one. */
  deadline?: string | undefined
  busy: boolean
}>()
defineEmits<{ close: []; submit: [terms: ContractTerms] }>()

const { t } = useI18n()

const start = computed(() =>
  props.kind === 'preContract' ? props.player.contractUntil : props.currentDate,
)
const baseDemand = computed(() => {
  if (props.kind === 'transfer') return undefined
  const ask = props.kind === 'free' ? getFreeAgentDemand : getPreContractDemand
  return ask(props.player, props.buyer, props.currentDate)
})
const terms = ref<ContractTerms>({
  salary: baseDemand.value ?? Math.max(500, Math.round(props.player.salary * FIRST_RAISE)),
  contractUntil: endOfMonthAfter(start.value, FIRST_LENGTH_MONTHS),
  squadRole: 'crucial',
})
const signedTerms = computed<ContractTerms>(() => {
  const { releaseClause, ...rest } = terms.value
  return releaseClause ? { ...rest, releaseClause } : rest
})
const demand = computed(() =>
  baseDemand.value === undefined
    ? undefined
    : Math.round(baseDemand.value * clauseWageFactor(props.player, terms.value.releaseClause)),
)

const answer = computed<{ accepted: boolean; reason?: LocalizedText }>(() => {
  const { player, buyer, currentDate } = props
  const { salary, contractUntil, releaseClause } = signedTerms.value
  if (props.kind === 'free') {
    return evaluateFreeAgentOffer(player, buyer, salary, contractUntil, currentDate, releaseClause)
  }
  if (props.kind === 'preContract') {
    const club = props.currentClub ?? undefined
    return evaluatePreContract(player, buyer, club, signedTerms.value, currentDate)
  }
  const { interested, reason } = evaluatePlayerInterest(player, buyer, salary, releaseClause)
  return { accepted: interested, ...(reason ? { reason } : {}) }
})
const refusal = computed(() =>
  answer.value.reason ? translate(answer.value.reason) : t('transfers.negotiation.termsRejected'),
)

const wageHint = computed(() =>
  t('transfers.negotiation.currentSalary', {
    value: formatOriginalMoney(
      toMonthlyWage(props.player.salary),
      currencyOfClub(props.player.clubId),
    ),
  }),
)
const notice = computed(() => {
  if (props.kind === 'free') return t('transfers.negotiation.freeAgentNotice')
  if (props.kind === 'preContract') {
    return t('transfers.preContract.notice', { date: formatGameDate(props.player.contractUntil) })
  }
  return props.deadline
    ? t('transfers.negotiation.clubAgreed', { date: formatGameDate(props.deadline) })
    : ''
})
</script>
