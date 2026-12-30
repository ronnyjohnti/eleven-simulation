<template>
  <SectionPanel :title="t('player.financialAndContract')" icon="account_balance_wallet">
    <div class="flex flex-col gap-1 p-4 rounded-xl bg-surface-container">
      <span class="text-xs text-on-surface-variant">{{ t('player.marketValue') }}</span>
      <strong class="font-headline-lg text-3xl text-tertiary-container">
        {{ formatMoney(player.value) }}
      </strong>
      <template v-if="form.matches > 0">
        <span class="text-sm text-on-surface-variant mt-1">{{ recentFormText(form, locale) }}</span>
        <span class="text-xs text-on-surface-variant">{{ formEffectText(form) }}</span>
      </template>
    </div>
    <dl class="flex flex-col text-sm">
      <div
        v-for="term in terms"
        :key="term.label"
        class="flex items-start justify-between gap-4 py-3 border-b border-outline-variant/10 last:border-b-0"
      >
        <dt class="text-on-surface-variant">{{ term.label }}</dt>
        <dd class="flex flex-col gap-1 text-right font-data-mono font-bold text-on-surface">
          {{ term.value }}
          <span
            v-for="detail in term.details"
            :key="detail"
            class="font-sans text-xs font-normal text-on-surface-variant"
          >
            {{ detail }}
          </span>
        </dd>
      </div>
    </dl>
    <PlayerContractActions
      v-if="isOwnPlayer && !loan"
      :key="player.id"
      :player="player"
      @changed="$emit('changed')"
    />
  </SectionPanel>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Player } from '@eleven/shared-types'
import { getPlayerForm, isBorrowed, wagePaidBy } from '@eleven/simulation-engine'
import SectionPanel from '@/components/app/SectionPanel.vue'
import { formatMonthYear } from '@/utils/formatters'
import { formatMonthlyWage, formatPlayerWage } from '@/utils/gameText'
import { currencyOfClub, formatMoney } from '@/utils/money'
import { formEffectText, recentFormText } from '@/utils/playerForm'
import PlayerContractActions from './PlayerContractActions.vue'

const props = defineProps<{
  player: Player
  clubName: (id: string) => string
  isOwnPlayer: boolean
}>()
defineEmits<{ changed: [] }>()

const { t, locale } = useI18n()

const form = computed(() => getPlayerForm(props.player))
const loan = computed(() => (isBorrowed(props.player) ? props.player.loan : undefined))
/** What each club pays while the player is on loan. */
const wageShares = computed(() => {
  const { player } = props
  const ownerId = loan.value?.loanedFromClubId
  if (!ownerId) return []
  return [player.clubId ?? '', ownerId].map((clubId) =>
    t('player.wageShare', {
      club: props.clubName(clubId),
      value: formatMonthlyWage(wagePaidBy(player, clubId), currencyOfClub(ownerId)),
    }),
  )
})
const terms = computed(() => {
  const { player } = props
  const until = (date: string) => formatMonthYear(date, locale.value)
  const ownerId = loan.value?.loanedFromClubId
  return [
    {
      label: t('player.monthlySalary'),
      value: player.clubId ? formatPlayerWage(player) : '—',
      details: wageShares.value,
    },
    {
      label: ownerId
        ? t('player.contractWith', { club: props.clubName(ownerId) })
        : t('player.contractTerm'),
      value: player.clubId ? until(player.contractUntil) : '—',
      details: [],
    },
    ...(player.releaseClause
      ? [
          {
            label: t('player.clauseRelease'),
            value: formatMoney(player.releaseClause),
            details: [],
          },
        ]
      : []),
    ...(player.preContract
      ? [
          {
            label: t('player.preContractWith', {
              club: props.clubName(player.preContract.clubId),
            }),
            value: until(player.preContract.contractUntil),
            details: [t('player.preContractStart', { date: until(player.contractUntil) })],
          },
        ]
      : []),
    ...(loan.value
      ? [
          {
            label: t('player.loanWith', { club: props.clubName(player.clubId ?? '') }),
            value: until(loan.value.loanUntil),
            details: [],
          },
        ]
      : []),
  ]
})
</script>
