<template>
  <SectionPanel :title="t('player.loan.title')" icon="swap_horiz">
    <dl class="flex flex-col gap-1.5">
      <div
        v-for="row in rows"
        :key="row.label"
        class="flex items-center justify-between gap-3 p-2 rounded-lg bg-surface-container-high/60 text-xs"
      >
        <dt class="flex items-center gap-2 text-on-surface">
          <span class="material-symbols-outlined text-[16px] text-secondary">{{ row.icon }}</span>
          {{ row.label }}
        </dt>
        <dd class="font-data-mono font-bold text-on-surface text-right">
          <RouterLink v-if="row.clubId" :to="clubRoute(row.clubId)" class="hover:text-primary">
            {{ row.value }}
          </RouterLink>
          <template v-else>{{ row.value }}</template>
        </dd>
      </div>
    </dl>

    <template v-if="isBorrower">
      <p class="text-xs text-on-surface-variant">{{ talksText }}</p>
      <div class="flex flex-wrap gap-2">
        <RowButton
          v-if="purchase?.type === 'option'"
          icon="shopping_bag"
          tone="primary"
          :disabled="busy"
          @click="asking = 'buy'"
        >
          {{ t('player.loan.useOption', { value: price }) }}
        </RowButton>
        <template v-if="purchase?.type !== 'obligation'">
          <RowButton icon="handshake" :disabled="!canTalk" @click="$emit('propose', 'permanent')">
            {{ t('player.loan.proposePurchase') }}
          </RowButton>
          <RowButton icon="more_time" :disabled="!canTalk" @click="$emit('propose', 'loan')">
            {{ t('player.loan.extend') }}
          </RowButton>
        </template>
        <RowButton
          icon="undo"
          tone="danger"
          :disabled="busy || Boolean(block)"
          @click="asking = 'return'"
        >
          {{ t('player.loan.return') }}
        </RowButton>
      </div>
      <p v-if="block" class="text-xs text-on-surface-variant">
        {{ t(`player.loan.blocked.${block}`) }}
      </p>
      <p v-if="error" class="text-xs text-error" role="alert">{{ error }}</p>
    </template>
    <p v-else-if="isOwner" class="text-xs text-on-surface-variant">{{ t('player.loan.lent') }}</p>
    <p v-else class="text-xs text-on-surface-variant">{{ t('player.loan.elsewhere') }}</p>

    <ConfirmDialog
      v-if="asking"
      :title="t(`player.loan.confirm.${asking}.title`)"
      :message="
        t(`player.loan.confirm.${asking}.message`, {
          player: player.name,
          club: clubName(loan.loanedFromClubId),
          value: price,
          count: LOAN_PURCHASE_YEARS,
        })
      "
      :confirm-label="t(`player.loan.confirm.${asking}.action`)"
      :busy="busy"
      @cancel="asking = null"
      @confirm="confirm"
    />
  </SectionPanel>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { Player, PlayerLoan } from '@eleven/shared-types'
import {
  LOAN_PURCHASE_YEARS,
  canDiscussLoan,
  earlyReturnBlock,
  loanTalksOpenOn,
  loansInProgress,
} from '@eleven/simulation-engine'
import ConfirmDialog from '@/components/app/ConfirmDialog.vue'
import RowButton from '@/components/app/RowButton.vue'
import SectionPanel from '@/components/app/SectionPanel.vue'
import { useSaveStore } from '@/stores/useSaveStore'
import { useTransferStore } from '@/stores/useTransferStore'
import { errorText, formatGameDate } from '@/utils/gameText'
import { currencyOfDeal, formatOriginalMoney } from '@/utils/money'
import { loanTermRows } from '@/utils/transferTerms'

const props = defineProps<{
  player: Player
  loan: PlayerLoan
  clubName: (id: string) => string
}>()
const emit = defineEmits<{ propose: [type: 'permanent' | 'loan']; changed: [] }>()

const { t } = useI18n()
const saveStore = useSaveStore()
const transferStore = useTransferStore()
const asking = ref<'buy' | 'return' | null>(null)
const busy = ref(false)
const error = ref('')

const ownId = computed(() => saveStore.currentSave?.playerClubId ?? '')
const today = computed(() => saveStore.currentSave?.currentDate ?? '')
const isBorrower = computed(() => props.player.clubId === ownId.value)
const isOwner = computed(() => props.loan.loanedFromClubId === ownId.value)
const purchase = computed(() => props.loan.purchase)
const currency = computed(() =>
  currencyOfDeal(props.loan.loanedFromClubId, props.player.clubId ?? ''),
)
const price = computed(() => formatOriginalMoney(purchase.value?.fee ?? 0, currency.value))
const block = computed(() => earlyReturnBlock(props.player))
const canTalk = computed(() => canDiscussLoan(props.player, ownId.value, today.value))
const talksText = computed(() => {
  if (purchase.value?.type === 'obligation') {
    return t('player.loan.sold', { date: formatGameDate(props.loan.loanUntil), value: price.value })
  }
  return canTalk.value
    ? t('player.loan.talksOpen')
    : t('player.loan.talksFrom', { date: formatGameDate(loanTalksOpenOn(props.loan)) })
})

const clubRoute = (id: string) => ({ name: 'club', params: { id } })
const rows = computed(() => {
  const club = (icon: string, label: string, id: string) => ({
    icon,
    label: t(`player.loan.${label}`),
    value: props.clubName(id),
    clubId: id,
  })
  const terms = loansInProgress([], [props.player]).flatMap((deal) =>
    loanTermRows(
      {
        ...deal,
        ...(props.loan.purchase ? { purchase: props.loan.purchase } : {}),
        ...(props.loan.noEarlyReturn ? { noEarlyReturn: true } : {}),
      },
      currency.value,
    ),
  )
  return [
    club('home', 'owner', props.loan.loanedFromClubId),
    club('sports_soccer', 'borrower', props.player.clubId ?? ''),
    ...terms.map((row) => ({ ...row, clubId: undefined })),
  ]
})

async function confirm() {
  const action = asking.value === 'buy' ? transferStore.buyFromLoan : transferStore.returnLoan
  busy.value = true
  error.value = ''
  try {
    await action(props.player.id, today.value)
    emit('changed')
  } catch (cause) {
    error.value = errorText(cause, 'transfers.actionFailed')
  } finally {
    busy.value = false
    asking.value = null
  }
}
</script>
