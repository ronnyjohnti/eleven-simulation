<template>
  <div class="bg-surface-container-low border border-outline-variant rounded p-4 lg:p-6 flex flex-col gap-4">
    <!-- Header -->
    <div class="flex items-center justify-between pb-3 border-b border-outline-variant/60">
      <h2 class="text-headline-sm font-headline-sm text-on-surface font-bold flex items-center gap-2">
        <span class="material-symbols-outlined text-tertiary-container text-[20px]">account_balance_wallet</span>
        {{ t('player.financialAndContract') }}
      </h2>
      <span
        v-if="isOwnPlayer"
        class="px-2 py-0.5 rounded bg-surface-container text-primary border border-primary/30 text-label-xs font-bold"
      >
        {{ t('squad.mySquad') }}
      </span>
    </div>

    <!-- Market Value Spotlight -->
    <div class="p-4 rounded bg-surface-container border border-outline-variant flex flex-col gap-1">
      <span class="text-label-xs font-label-xs text-outline uppercase tracking-wider">
        {{ t('player.marketValue') }}
      </span>
      <div class="flex items-baseline justify-between">
        <span class="text-headline-lg lg:text-display-md font-display-md text-tertiary-container leading-none">
          {{ formatMoney(player.value) }}
        </span>
      </div>
      <template v-if="form.matches > 0">
        <span class="text-body-sm text-on-surface-variant mt-1">{{ formText }}</span>
        <span class="text-label-xs font-label-xs text-outline">{{ formEffect }}</span>
      </template>
    </div>

    <!-- Contract Terms Grid -->
    <div class="grid gap-3 text-body-sm" :class="loan ? 'grid-cols-1' : 'grid-cols-2'">
      <div class="p-3 rounded bg-surface-container border border-outline-variant/50 flex flex-col">
        <span class="text-outline text-label-xs font-label-xs">{{ t('player.monthlySalary') }}</span>
        <span class="text-on-surface font-data-mono font-bold mt-1 text-body-md">
          {{ formatPlayerWage(player) }}
        </span>
        <template v-if="loan">
          <span v-for="share in wageShares" :key="share.clubId" class="text-label-xs text-on-surface-variant mt-1">
            {{ share.text }}
          </span>
        </template>
      </div>
      <div class="p-3 rounded bg-surface-container border border-outline-variant/50 flex flex-col">
        <span class="text-outline text-label-xs font-label-xs">
          {{ loan ? t('player.contractWith', { club: clubName(loan.loanedFromClubId) }) : t('player.contractTerm') }}
        </span>
        <span class="text-on-surface font-data-mono font-bold mt-1 text-body-md">
          {{ player.clubId ? formatMonthYear(player.contractUntil, locale) : '—' }}
        </span>
        <template v-if="loan">
          <span class="text-outline text-label-xs font-label-xs mt-2">
            {{ t('player.loanWith', { club: clubName(player.clubId ?? '') }) }}
          </span>
          <span class="text-on-surface font-data-mono font-bold mt-1 text-body-md">
            {{ formatMonthYear(loan.loanUntil, locale) }}
          </span>
        </template>
      </div>
    </div>

    <!-- Operational Action Buttons (Only for club's own player) -->
    <div v-if="isOwnPlayer && !loan" class="flex flex-col gap-3 pt-2 border-t border-outline-variant/60">
      <div v-if="!showRenewForm && !confirmingRelease" class="flex flex-col gap-2">
        <button
          type="button"
          class="w-full flex items-center justify-center gap-1.5 bg-primary-container hover:bg-primary text-on-primary font-headline-sm text-label-md font-bold py-2.5 rounded uppercase tracking-wider transition-all duration-150 active:scale-95 shadow-[0_0_12px_rgba(0,230,118,0.25)]"
          @click="emit('openRenew')"
        >
          <span class="material-symbols-outlined text-[18px]">history_edu</span>
          <span>{{ t('player.renewContract') }}</span>
        </button>

        <button
          type="button"
          class="w-full flex items-center justify-center gap-1 bg-surface-container border border-outline-variant hover:border-error text-on-surface-variant hover:text-error text-label-xs font-label-xs font-bold py-2 rounded transition-colors active:scale-95"
          @click="emit('askRelease')"
        >
          <span class="material-symbols-outlined text-[16px]">person_remove</span>
          <span>{{ t('player.releasePlayer') }}</span>
        </button>
      </div>

      <!-- Release Confirmation -->
      <div v-if="confirmingRelease" class="p-3 rounded bg-error-container/20 border border-error/40 flex flex-col gap-2">
        <p class="text-body-sm text-error font-medium">{{ t('player.releaseConfirm') }}</p>
        <div class="flex items-center gap-2">
          <button
            type="button"
            class="flex-1 py-1.5 px-3 rounded bg-error text-on-error font-bold text-label-xs uppercase tracking-wider disabled:opacity-50"
            :disabled="actionBusy"
            @click="emit('confirmRelease')"
          >
            {{ t('common.confirm') }}
          </button>
          <button
            type="button"
            class="flex-1 py-1.5 px-3 rounded bg-surface-container border border-outline-variant text-on-surface font-bold text-label-xs uppercase tracking-wider"
            :disabled="actionBusy"
            @click="emit('cancelRelease')"
          >
            {{ t('common.cancel') }}
          </button>
        </div>
      </div>

      <!-- Renewal Form -->
      <form v-if="showRenewForm" class="flex flex-col gap-3 p-3 rounded bg-surface-container border border-outline-variant" @submit.prevent="emit('submitRenew')">
        <div class="flex flex-col gap-1">
          <label class="text-label-xs font-label-xs text-outline">{{ t('transfers.salary') }} ({{ t('player.monthly') }})</label>
          <MoneyInput
            :model-value="renewSalary"
            required
            class="bg-surface-container-high border border-outline-variant rounded px-3 py-1.5 text-body-sm text-on-surface font-data-mono focus:border-primary focus:outline-none"
            @update:model-value="emit('update:renewSalary', $event)"
          />
        </div>

        <div class="flex flex-col gap-1">
          <label class="text-label-xs font-label-xs text-outline">{{ t('player.contractYears') }}</label>
          <select
            :value="renewYears"
            class="bg-surface-container-high border border-outline-variant rounded px-3 py-1.5 text-body-sm text-on-surface font-data-mono focus:border-primary focus:outline-none"
            @change="emit('update:renewYears', Number(($event.target as HTMLSelectElement).value))"
          >
            <option :value="1">1</option>
            <option :value="2">2</option>
            <option :value="3">3</option>
            <option :value="4">4</option>
            <option :value="5">5</option>
          </select>
        </div>

        <div class="flex items-center gap-2 mt-1">
          <button
            type="submit"
            class="flex-1 py-2 px-3 rounded bg-primary-container text-on-primary font-bold text-label-xs uppercase tracking-wider disabled:opacity-50"
            :disabled="actionBusy"
          >
            {{ t('common.confirm') }}
          </button>
          <button
            type="button"
            class="flex-1 py-2 px-3 rounded bg-surface-container-high border border-outline-variant text-on-surface font-bold text-label-xs uppercase tracking-wider"
            :disabled="actionBusy"
            @click="emit('cancelRenew')"
          >
            {{ t('common.cancel') }}
          </button>
        </div>
      </form>

      <!-- Feedback message -->
      <div
        v-if="feedbackMsg"
        class="p-2.5 rounded text-label-xs font-label-xs font-semibold"
        :class="feedbackType === 'success' ? 'bg-primary/20 text-primary border border-primary/30' : 'bg-error-container/20 text-error border border-error/40'"
      >
        {{ feedbackMsg }}
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Player } from '@eleven/shared-types'
import { getPlayerForm, isBorrowed, wagePaidBy } from '@eleven/simulation-engine'
import { formatMonthYear } from '@/utils/formatters'
import { formatMonthlyWage, formatPlayerWage } from '@/utils/gameText'
import MoneyInput from '@/components/app/MoneyInput.vue'
import { currencyOfClub, formatMoney } from '@/utils/money'

const props = defineProps<{
  player: Player
  clubName: (id: string) => string
  isOwnPlayer: boolean
  actionBusy: boolean
  showRenewForm: boolean
  confirmingRelease: boolean
  renewSalary: number
  renewYears: number
  feedbackMsg: string
  feedbackType: 'success' | 'error'
}>()

const emit = defineEmits<{
  (e: 'openRenew'): void
  (e: 'cancelRenew'): void
  (e: 'submitRenew'): void
  (e: 'askRelease'): void
  (e: 'confirmRelease'): void
  (e: 'cancelRelease'): void
  (e: 'update:renewSalary', value: number): void
  (e: 'update:renewYears', value: number): void
}>()

const { t, locale } = useI18n()

const loan = computed(() => (isBorrowed(props.player) ? props.player.loan : undefined))
/** What each club pays while the player is on loan. */
const wageShares = computed(() => {
  const { player } = props
  const ownerId = player.loan?.loanedFromClubId ?? ''
  return [player.clubId ?? '', ownerId].map((clubId) => ({
    clubId,
    text: t('player.wageShare', {
      club: props.clubName(clubId),
      value: formatMonthlyWage(wagePaidBy(player, clubId), currencyOfClub(ownerId)),
    }),
  }))
})

const form = computed(() => getPlayerForm(props.player))
const formText = computed(() => {
  const { matches, played, averageRating } = form.value
  if (averageRating === null) return t('player.recentFormNone', { matches })
  const rating = averageRating.toLocaleString(locale.value, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })
  return t('player.recentForm', { matches, played, rating })
})
const formEffect = computed(() => {
  const percent = Math.round((form.value.valueFactor - 1) * 100)
  const sign = percent > 0 ? '+' : percent < 0 ? '−' : ''
  return t('player.formEffect', { value: `${sign}${Math.abs(percent)}%` })
})
</script>
