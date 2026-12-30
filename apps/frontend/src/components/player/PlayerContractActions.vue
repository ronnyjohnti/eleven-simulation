<template>
  <div class="flex flex-col gap-3 pt-3 border-t border-outline-variant/15">
    <div v-if="!renewing" class="flex flex-wrap items-center gap-2">
      <RowButton v-if="!player.preContract" icon="history_edu" tone="primary" @click="openRenewal">
        {{ t('player.renewContract') }}
      </RowButton>
      <RowButton icon="person_remove" tone="danger" @click="releasing = true">
        {{ t('player.releasePlayer') }}
      </RowButton>
    </div>
    <form v-else class="flex flex-col gap-4" @submit.prevent="renew">
      <PlayerTermsFields v-model="terms" :player="player" :start="today" :wage-hint="wageHint" />
      <div class="flex gap-2">
        <RowButton type="submit" icon="check" tone="primary" :disabled="busy">
          {{ t('common.confirm') }}
        </RowButton>
        <RowButton icon="close" :disabled="busy" @click="renewing = false">
          {{ t('common.cancel') }}
        </RowButton>
      </div>
    </form>
    <p
      v-if="feedback"
      role="status"
      class="p-3 rounded-lg text-xs font-semibold"
      :class="feedback.isError ? 'bg-error/10 text-error' : 'bg-primary/10 text-primary'"
    >
      {{ feedback.text }}
    </p>
    <ConfirmDialog
      v-if="releasing"
      :title="t('player.releasePlayer')"
      :message="t('player.releaseConfirm')"
      :confirm-label="t('player.releaseAction')"
      :busy="busy"
      @cancel="releasing = false"
      @confirm="release"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { Player } from '@eleven/shared-types'
import ConfirmDialog from '@/components/app/ConfirmDialog.vue'
import RowButton from '@/components/app/RowButton.vue'
import PlayerTermsFields from '@/components/transfer/PlayerTermsFields.vue'
import { useSaveStore } from '@/stores/useSaveStore'
import { useTransferStore } from '@/stores/useTransferStore'
import { currencyOfClub, formatOriginalMoney } from '@/utils/money'
import { contractEnds, endOfMonthAfter } from '@/utils/contractDates'
import { errorText, formatMonthlyWage, toMonthlyWage, translate } from '@/utils/gameText'
import type { ContractTerms } from '@/utils/transferTerms'

const FIRST_RAISE = 1.1
const EXTRA_MONTHS = 24

/** Renews or ends the contract of a player of the club. */
const props = defineProps<{ player: Player }>()
const emit = defineEmits<{ changed: [] }>()

const { t } = useI18n()
const router = useRouter()
const saveStore = useSaveStore()
const transferStore = useTransferStore()

const renewing = ref(false)
const releasing = ref(false)
const busy = ref(false)
const terms = ref<ContractTerms>({ salary: 0, contractUntil: '' })
const feedback = ref<{ text: string; isError: boolean } | null>(null)

const today = computed(() => saveStore.currentSave?.currentDate ?? '')
const playerWage = computed(() =>
  formatOriginalMoney(toMonthlyWage(props.player.salary), currencyOfClub(props.player.clubId)),
)
const wageHint = computed(() =>
  t('transfers.negotiation.currentSalary', { value: playerWage.value }),
)

function openRenewal() {
  const { salary, contractUntil, releaseClause } = props.player
  // Two more years, as far as a contract may go
  const longer = endOfMonthAfter(
    contractUntil > today.value ? contractUntil : today.value,
    EXTRA_MONTHS,
  )
  const last = contractEnds(today.value).at(-1)!
  terms.value = {
    salary: Math.max(500, Math.round(salary * FIRST_RAISE)),
    contractUntil: longer < last ? longer : last,
    ...(releaseClause ? { releaseClause } : {}),
  }
  feedback.value = null
  renewing.value = true
}

async function run(action: () => Promise<void>, failure: string) {
  busy.value = true
  feedback.value = null
  try {
    await action()
  } catch (cause) {
    feedback.value = { text: errorText(cause, failure), isError: true }
  } finally {
    busy.value = false
  }
}

const renew = () =>
  run(async () => {
    const answer = await transferStore.renewContract(
      props.player.id,
      terms.value.salary,
      terms.value.contractUntil,
      today.value,
      terms.value.releaseClause || undefined,
    )
    if (answer.accepted) {
      renewing.value = false
      feedback.value = { text: t('player.renewSuccess'), isError: false }
      emit('changed')
      return
    }
    const asked = answer.requestedSalary ? ` (${formatMonthlyWage(answer.requestedSalary)})` : ''
    const reason = answer.reason ? translate(answer.reason) : t('player.renewRejected')
    feedback.value = { text: `${reason}${asked}`, isError: true }
  }, 'player.renewRejected')

const release = () =>
  run(async () => {
    try {
      await transferStore.releaseClubPlayer(props.player.id)
    } finally {
      releasing.value = false
    }
    await router.push({ name: 'squad' })
  }, 'player.releaseError')
</script>
