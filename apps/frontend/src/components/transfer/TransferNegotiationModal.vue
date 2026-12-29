<template>
  <div class="fixed inset-0 z-50 bg-surface-container-lowest/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
    <div class="bg-surface border border-outline-variant rounded-xl w-full max-w-4xl shadow-2xl flex flex-col my-auto max-h-[92vh] overflow-hidden">
      <!-- Modal Top Bar -->
      <header class="bg-surface-container-low px-4 sm:px-6 py-4 border-b border-outline-variant flex flex-col sm:flex-row sm:items-center justify-between gap-4 shrink-0">
        <!-- Athlete Header Info -->
        <div class="flex items-center gap-3">
          <div class="relative w-12 h-12 rounded bg-surface-container-highest border-2 border-primary-container flex items-center justify-center shrink-0">
            <PlayerPhoto :player-id="player.id" :name="player.name" :size="48" class="w-full h-full object-cover rounded" />
            <span class="absolute -bottom-1 -right-1 px-1 rounded bg-primary text-on-primary font-data-mono font-bold text-[10px]">
              {{ playerOverall }}
            </span>
          </div>

          <div class="flex flex-col">
            <div class="flex items-center gap-2 flex-wrap">
              <h2 class="text-headline-md font-headline-md text-on-surface font-bold tracking-tight">
                {{ player.name }}
              </h2>
              <PositionBadge :position="primaryPos" size="xs" />
              <CountryFlag :country="player.nationality" size="small" />
              <span class="text-label-xs text-outline font-data-mono">{{ player.age }} {{ t('player.yearsOld') }}</span>
            </div>
            <div class="text-body-sm font-body-sm text-on-surface-variant flex items-center gap-2 mt-0.5 flex-wrap">
              <div v-if="displaySellerClub" class="flex items-center gap-1">
                <span>{{ t('player.club') }}:</span>
                <ClubCrest :club="displaySellerClub" :size="14" />
                <strong class="text-on-surface">{{ displaySellerClub.name }}</strong>
              </div>
              <span v-else class="text-outline italic">{{ t('player.freeAgent') }}</span>
              <span>•</span>
              <span>{{ t('player.marketValue') }}: <strong class="text-tertiary-container font-data-mono">{{ dealMoney(player.value) }}</strong></span>
            </div>
          </div>
        </div>

        <!-- Close button -->
        <button
          type="button"
          class="p-1.5 rounded hover:bg-surface-container text-on-surface-variant hover:text-on-surface transition-colors self-end sm:self-center cursor-pointer"
          :aria-label="t('common.close')"
          @click="emit('close')"
        >
          <span class="material-symbols-outlined text-[22px]">close</span>
        </button>
      </header>

      <!-- Stepper / Mode Header Indicator -->
      <!-- Mode 1: Outgoing Offer 2-Stage Stepper -->
      <div v-if="isFree" class="px-4 sm:px-6 py-3 bg-surface-container-lowest border-b border-outline-variant text-body-sm text-on-surface-variant shrink-0">
        {{ t('transfers.negotiation.freeAgentNotice') }}
      </div>
      <div v-else-if="mode !== 'counter'" class="grid grid-cols-2 bg-surface-container-lowest border-b border-outline-variant shrink-0">
        <div
          class="px-4 sm:px-6 py-3 flex items-center gap-3 border-b-2 transition-all cursor-pointer"
          :class="currentStage === 1 ? 'border-primary bg-surface-container-high/40' : 'border-transparent opacity-70 hover:opacity-100'"
          @click="currentStage = 1"
        >
          <div
            class="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold font-data-mono shrink-0"
            :class="stage1Completed ? 'bg-primary text-on-primary' : 'bg-primary-container text-on-primary'"
          >
            <span v-if="stage1Completed" class="material-symbols-outlined text-[14px]">check</span>
            <span v-else>1</span>
          </div>
          <div class="flex flex-col truncate">
            <span class="text-label-xs font-label-xs uppercase tracking-wider font-bold truncate" :class="currentStage === 1 ? 'text-primary' : 'text-on-surface-variant'">
              {{ t('transfers.stage1Title') }}
            </span>
            <span class="text-[11px] text-outline truncate hidden sm:block">
              {{ stage1Completed ? t('transfers.status.accepted') : t('transfers.stage1Desc') }}
            </span>
          </div>
        </div>

        <div
          class="px-4 sm:px-6 py-3 flex items-center gap-3 border-b-2 transition-all"
          :class="[
            currentStage === 2 ? 'border-secondary bg-surface-container-high/40' : 'border-transparent',
            !stage1Completed && sellerClub ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer opacity-70 hover:opacity-100'
          ]"
          @click="stage1Completed || !sellerClub ? currentStage = 2 : null"
        >
          <div
            class="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold font-data-mono shrink-0"
            :class="stage1Completed || !sellerClub ? 'bg-secondary text-on-secondary' : 'bg-surface-container text-outline'"
          >
            <span v-if="!stage1Completed && sellerClub" class="material-symbols-outlined text-[14px]">lock</span>
            <span v-else>2</span>
          </div>
          <div class="flex flex-col truncate">
            <span class="text-label-xs font-label-xs uppercase tracking-wider font-bold truncate" :class="currentStage === 2 ? 'text-secondary' : 'text-on-surface-variant'">
              {{ t('transfers.stage2Title') }}
            </span>
            <span class="text-[11px] text-outline truncate hidden sm:block">
              {{ t('transfers.stage2Desc') }}
            </span>
          </div>
        </div>
      </div>

      <!-- Mode 2: Counter-Proposal Header Bar -->
      <div v-else class="bg-surface-container-lowest px-4 sm:px-6 py-3 border-b border-outline-variant flex items-center justify-between gap-4 flex-wrap shrink-0">
        <div class="flex items-center gap-2.5">
          <span class="material-symbols-outlined text-secondary text-[22px]">swap_horiz</span>
          <div class="flex flex-col">
            <span class="text-label-xs font-label-xs uppercase tracking-wider font-bold text-secondary">
              {{ t('transfers.counterModalTitle') }}
            </span>
            <span class="text-xs text-on-surface flex items-center gap-2 flex-wrap">
              <span>{{ t('transfers.counterModalOriginalOffer', { value: isLoanCounter ? t('transfers.types.loan') : dealMoney(incomingOffer?.fee ?? player.value) }) }}</span>
              <span class="text-outline">•</span>
              <span class="font-bold text-on-surface-variant">{{ buyerClub.name }}</span>
            </span>
          </div>
        </div>

        <div v-if="remainingPatienceDays !== null" class="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-data-mono font-bold" :class="remainingPatienceDays <= 2 ? 'bg-error/20 text-error border border-error/40' : 'bg-amber-500/10 border border-amber-500/30 text-tertiary-container'">
          <span class="material-symbols-outlined text-[16px]">schedule</span>
          <span>{{ t('inbox.proposalOverview.patienceRemaining', { days: remainingPatienceDays }) }}</span>
        </div>
      </div>

      <!-- Scrollable Modal Body -->
      <div class="p-4 sm:p-6 overflow-y-auto space-y-5 flex-1">
        <!-- Error Banner -->
        <div v-if="modalError" class="p-3 rounded bg-error-container/20 border border-error/50 text-error text-body-sm">
          {{ modalError }}
        </div>

        <!-- Dispatched Confirmation Card -->
        <div v-if="dispatchedFeedback && !modalError" class="p-6 rounded-xl bg-surface-container border border-outline-variant flex flex-col items-center text-center gap-4">
          <div class="w-14 h-14 rounded-full bg-primary/15 text-primary flex items-center justify-center">
            <span class="material-symbols-outlined text-[32px]">schedule_send</span>
          </div>
          <div class="flex flex-col gap-1 max-w-md">
            <h3 class="text-headline-sm font-bold text-on-surface">
              {{ dispatchedFeedback.type === 'counter' ? t('transfers.counterDispatched') : t('transfers.offerDispatched') }}
            </h3>
            <p class="text-body-sm text-on-surface-variant">
              {{ t('transfers.estimatedResponse', { hours: dispatchedFeedback.delayHours }) }}
            </p>
            <span class="text-xs text-outline mt-2">
              {{ t('transfers.negotiation.timeNotice') }}
            </span>
          </div>
          <button
            type="button"
            class="mt-2 px-6 py-2.5 rounded bg-primary-container hover:bg-primary text-on-primary font-bold text-label-md uppercase tracking-wider transition-all cursor-pointer"
            @click="emit('close')"
          >
            {{ t('common.close') }}
          </button>
        </div>

        <!-- COUNTER-PROPOSAL PANEL (mode === 'counter') -->
        <div v-else-if="isLoanCounter" class="flex flex-col gap-5">
          <LoanTermsFields
            v-model="loanTerms"
            counter
            :player="player"
            :currency="dealCurrency"
            :current-date="currentDate"
          />
          <div class="flex items-center justify-between gap-3">
            <span
              class="px-2 py-0.5 rounded text-label-xs font-bold border"
              :class="FORECAST_CLASSES[feeForecast]"
            >
              {{ t(`transfers.negotiation.forecast.${feeForecast}`) }}
            </span>
            <BaseButton variant="accent" :disabled="actionBusy" @click="handleSendCounterOffer">
              {{ t('transfers.counterModalSubmit') }}
            </BaseButton>
          </div>
        </div>
        <div v-else-if="mode === 'counter'" class="flex flex-col gap-5">
          <!-- Counter Fee Slider & Numeric input -->
          <div class="p-4 rounded-lg bg-surface-container border border-outline-variant flex flex-col gap-3">
            <div class="flex items-end justify-between flex-wrap gap-2">
              <div>
                <span class="text-label-xs uppercase tracking-wider text-outline">{{ t('transfers.counterFeeLabel') }}</span>
                <div class="text-display-md font-data-mono font-bold text-secondary tracking-tight">
                  {{ dealMoney(offerFee) }}
                </div>
              </div>
              <div class="flex items-center gap-2">
                <span class="px-2 py-0.5 rounded text-label-xs font-bold bg-surface-container-high border border-outline-variant text-on-surface">
                  {{ t('transfers.counterDifference', { diff: counterDiffPercent }) }}
                </span>
                <span
                  class="px-2 py-0.5 rounded text-label-xs font-bold border"
                  :class="FORECAST_CLASSES[feeForecast]"
                >
                  {{ t(`transfers.negotiation.forecast.${feeForecast}`) }}
                </span>
              </div>
            </div>

            <!-- Slider -->
            <input
              v-model.number="offerFee"
              type="range"
              :min="counterRange.min"
              :max="counterRange.max"
              :step="counterRange.step"
              class="w-full accent-secondary cursor-pointer"
              @input="plan.useDefaultDownpayment"
            />
            <div class="flex justify-between text-[11px] font-data-mono text-outline">
              <span>{{ formatMoney(counterRange.min, dealCurrency) }}</span>
              <span class="text-on-surface font-semibold">{{ t('transfers.negotiation.original', { value: dealMoney(incomingOffer?.fee ?? player.value) }) }}</span>
              <span>{{ formatMoney(counterRange.max, dealCurrency) }}</span>
            </div>
          </div>

          <!-- Counter Payment Breakdown: Downpayment + Installments -->
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <!-- Downpayment -->
            <div class="p-3 rounded-lg bg-surface-container border border-outline-variant flex flex-col gap-1.5">
              <span class="text-label-xs uppercase text-outline">{{ t('transfers.counterDownpayment') }}</span>
              <MoneyInput
                :model-value="downpayment"
                lazy
                :aria-label="t('transfers.counterDownpayment')"
                :currency="dealCurrency"
                class="w-full bg-surface-container-highest border border-outline-variant rounded px-2.5 py-1.5 text-body-md font-data-mono text-on-surface focus:border-secondary focus:outline-none"
                @update:model-value="plan.setDownpayment"
              />
              <span class="text-[11px] text-outline">{{ t('transfers.negotiation.immediateReceipt') }}</span>
            </div>

            <!-- Installments remainder -->
            <div class="p-3 rounded-lg bg-surface-container border border-outline-variant flex flex-col gap-1.5">
              <span class="text-label-xs uppercase text-outline">{{ t('transfers.counterInstallments') }}</span>
              <div class="flex items-center justify-between text-body-md font-data-mono">
                <span class="text-primary font-bold">{{ dealMoney(installmentRemainder) }}</span>
                <button
                  type="button"
                  class="px-2 py-1 rounded bg-surface-container-high hover:bg-surface-container border border-outline-variant text-[11px] text-on-surface cursor-pointer"
                  @click="plan.addRow"
                >
                  + {{ t('transfers.schedule.addInstallment') }}
                </button>
              </div>
              <span class="text-[11px] text-outline">{{ t('transfers.negotiation.receivableCount', { count: scheduleRows.length }, scheduleRows.length) }}</span>
            </div>
          </div>

          <!-- Installments Table if active -->
          <div v-if="scheduleRows.length > 0" class="p-3 rounded-lg bg-surface-container border border-outline-variant space-y-2">
            <span class="text-label-xs uppercase text-outline block">{{ t('transfers.schedule.title') }}</span>
            <p v-if="!plan.isBalanced.value" class="text-error text-body-sm" role="alert">
              {{ t('transfers.schedule.mismatch', { value: dealMoney(installmentRemainder) }) }}
            </p>
            <div
              v-for="(inst, idx) in scheduleRows"
              :key="inst.id"
              class="flex items-center gap-2"
            >
              <MoneyInput
                v-model="inst.amount"
                :currency="dealCurrency"
                class="flex-1 min-w-0 bg-surface-container-highest border border-outline-variant rounded px-2.5 py-1 text-body-sm font-data-mono text-on-surface"
                :placeholder="t('transfers.schedule.amount')"
              />
              <input
                v-model="inst.dueDate"
                type="date"
                class="w-36 bg-surface-container-highest border border-outline-variant rounded px-2 py-1 text-body-sm font-data-mono text-on-surface"
              />
              <button
                type="button"
                class="p-1 rounded text-outline hover:text-error cursor-pointer"
                @click="plan.removeRow(idx)"
              >
                <span class="material-symbols-outlined text-[18px]">delete</span>
              </button>
            </div>
          </div>

          <TransferClauseFields :currency="dealCurrency" v-model:bonuses="bonuses" v-model:sell-on="sellOnPercent" />

          <!-- Counter Actions -->
          <div class="flex items-center justify-between pt-3 border-t border-outline-variant/60">
            <button
              type="button"
              class="px-4 py-2 rounded bg-surface-container hover:bg-surface-container-high text-on-surface text-label-xs uppercase font-bold cursor-pointer"
              @click="emit('close')"
            >
              {{ t('common.cancel') }}
            </button>
            <button
              type="button"
              class="px-6 py-2.5 rounded bg-secondary text-on-secondary hover:bg-secondary-container font-headline-sm font-bold text-label-md uppercase tracking-wider transition-all shadow-md active:scale-95 disabled:opacity-50 cursor-pointer flex items-center gap-2"
              :disabled="actionBusy || !plan.isBalanced.value"
              @click="handleSendCounterOffer"
            >
              <span class="material-symbols-outlined text-[18px]">swap_horiz</span>
              <span>{{ t('transfers.counterModalSubmit') }}</span>
            </button>
          </div>
        </div>

        <!-- ETAPA 1 PANEL: ACORDO COM O CLUBE (mode !== 'counter') -->
        <div v-else-if="currentStage === 1" class="flex flex-col gap-5">
          <template v-if="sellerClub">
            <!-- Operation Type -->
            <div class="flex items-center justify-between pb-3 border-b border-outline-variant/60">
              <span class="text-label-xs font-label-xs uppercase tracking-wider text-outline">{{ t('transfers.offerType') }}:</span>
              <div class="flex items-center gap-2">
                <button
                  type="button"
                  class="px-3 py-1 rounded text-label-xs font-bold transition-all cursor-pointer"
                  :class="offerType === 'permanent' ? 'bg-primary text-on-primary shadow-sm' : 'bg-surface-container text-on-surface-variant hover:text-on-surface'"
                  @click="offerType = 'permanent'"
                >
                  {{ t('transfers.types.permanent') }}
                </button>
                <button
                  type="button"
                  class="px-3 py-1 rounded text-label-xs font-bold transition-all cursor-pointer"
                  :class="offerType === 'loan' ? 'bg-secondary text-on-secondary shadow-sm' : 'bg-surface-container text-on-surface-variant hover:text-on-surface'"
                  @click="offerType = 'loan'"
                >
                  {{ t(loanInProgress ? 'transfers.types.extension' : 'transfers.types.loan') }}
                </button>
              </div>
            </div>

            <!-- PERMANENT TRANSFER STRUCTURE -->
            <div v-if="offerType === 'permanent'" class="flex flex-col gap-4">
              <!-- Total Fee with Quick Slider -->
              <div class="p-4 rounded-lg bg-surface-container border border-outline-variant flex flex-col gap-3">
                <div class="flex items-end justify-between">
                  <div>
                    <span class="text-label-xs uppercase tracking-wider text-outline">{{ t('transfers.offerAmount') }}</span>
                    <div class="text-display-md font-data-mono font-bold text-primary tracking-tight">
                      {{ dealMoney(offerFee) }}
                    </div>
                  </div>
                  <div class="text-right">
                    <span
                      class="px-2 py-0.5 rounded text-label-xs font-bold border"
                      :class="FORECAST_CLASSES[feeForecast]"
                    >
                      {{ t(`transfers.negotiation.forecast.${feeForecast}`) }}
                    </span>
                  </div>
                </div>

                <!-- Slider -->
                <input
                  v-model.number="offerFee"
                  type="range"
                  :min="outgoingRange.min"
                  :max="outgoingRange.max"
                  :step="outgoingRange.step"
                  class="w-full accent-primary cursor-pointer"
                  @input="plan.useDefaultDownpayment"
                />
                <div class="flex justify-between text-[11px] font-data-mono text-outline">
                  <span>{{ formatMoney(outgoingRange.min, dealCurrency) }}</span>
                  <span class="text-on-surface font-semibold">{{ t('transfers.negotiation.base', { value: dealMoney(player.value) }) }}</span>
                  <span>{{ formatMoney(outgoingRange.max, dealCurrency) }}</span>
                </div>
              </div>

              <!-- Payment Breakdown: Upfront Downpayment + Installments -->
              <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                <!-- Downpayment -->
                <div class="p-3 rounded-lg bg-surface-container border border-outline-variant flex flex-col gap-1.5">
                  <span class="text-label-xs uppercase text-outline">{{ t('transfers.downpayment') }}</span>
                  <MoneyInput
                :model-value="downpayment"
                lazy
                :aria-label="t('transfers.downpayment')"
                :currency="dealCurrency"
                class="w-full bg-surface-container-highest border border-outline-variant rounded px-2.5 py-1.5 text-body-md font-data-mono text-on-surface focus:border-primary focus:outline-none"
                @update:model-value="plan.setDownpayment"
              />
                  <span class="text-[11px] text-outline">{{ t('transfers.negotiation.budgetImpact') }}</span>
                </div>

                <!-- Installments remainder -->
                <div class="p-3 rounded-lg bg-surface-container border border-outline-variant flex flex-col gap-1.5">
                  <span class="text-label-xs uppercase text-outline">{{ t('transfers.installments') }}</span>
                  <div class="flex items-center justify-between text-body-md font-data-mono">
                    <span class="text-secondary font-bold">{{ dealMoney(installmentRemainder) }}</span>
                    <button
                      type="button"
                      class="px-2 py-1 rounded bg-surface-container-high hover:bg-surface-container border border-outline-variant text-[11px] text-on-surface cursor-pointer"
                      @click="plan.addRow"
                    >
                      + {{ t('transfers.schedule.addInstallment') }}
                    </button>
                  </div>
                  <span class="text-[11px] text-outline">{{ t('transfers.negotiation.scheduledCount', { count: scheduleRows.length }, scheduleRows.length) }}</span>
                </div>
              </div>

              <!-- Installments Table if active -->
              <div v-if="scheduleRows.length > 0" class="p-3 rounded-lg bg-surface-container border border-outline-variant space-y-2">
                <span class="text-label-xs uppercase text-outline block">{{ t('transfers.schedule.title') }}</span>
            <p v-if="!plan.isBalanced.value" class="text-error text-body-sm" role="alert">
              {{ t('transfers.schedule.mismatch', { value: dealMoney(installmentRemainder) }) }}
            </p>
                <div
                  v-for="(inst, idx) in scheduleRows"
                  :key="inst.id"
                  class="flex items-center gap-2"
                >
                  <MoneyInput
                v-model="inst.amount"
                :currency="dealCurrency"
                class="flex-1 min-w-0 bg-surface-container-highest border border-outline-variant rounded px-2.5 py-1 text-body-sm font-data-mono text-on-surface"
                    :placeholder="t('transfers.schedule.amount')"
                  />
                  <input
                    v-model="inst.dueDate"
                    type="date"
                    class="w-36 bg-surface-container-highest border border-outline-variant rounded px-2 py-1 text-body-sm font-data-mono text-on-surface"
                  />
                  <button
                    type="button"
                    class="p-1 rounded text-outline hover:text-error cursor-pointer"
                    @click="plan.removeRow(idx)"
                  >
                    <span class="material-symbols-outlined text-[18px]">delete</span>
                  </button>
                </div>
              </div>

              <TransferBudgetCheck :years="budgetYears" />

              <TransferClauseFields :currency="dealCurrency" v-model:bonuses="bonuses" v-model:sell-on="sellOnPercent" />
            </div>

            <!-- LOAN STRUCTURE -->
            <div v-else class="flex flex-col gap-4">
              <LoanTermsFields
                v-model="loanTerms"
                :player="player"
                :currency="dealCurrency"
                :current-date="currentDate"
                :extends-from="loanInProgress?.loanUntil"
              />
              <p class="text-body-sm text-on-surface-variant">
                <span
                  class="px-2 py-0.5 rounded text-label-xs font-bold border"
                  :class="FORECAST_CLASSES[loanForecast]"
                >
                  {{ t(`transfers.negotiation.forecast.${loanForecast}`) }}
                </span>
              </p>
              <TransferBudgetCheck v-if="loanBudgetYears.length > 0" :years="loanBudgetYears" />
            </div>

            <!-- Button: Enviar Proposta ao Clube com tempo realista (1h a 3 dias) -->
            <div class="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                class="px-5 py-2.5 rounded bg-primary-container hover:bg-primary text-on-primary font-headline-sm font-bold text-label-md uppercase tracking-wider transition-all shadow-md active:scale-95 flex items-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                :disabled="actionBusy || !canSend"
                @click="handleSendOfferToClub"
              >
                <span>{{ t('transfers.sendOfferToClub') }}</span>
                <span class="material-symbols-outlined text-[18px]">send</span>
              </button>
            </div>
          </template>
        </div>

        <!-- ETAPA 2 PANEL: TERMOS COM O JOGADOR (apenas quando o clube aceitou ou atleta livre) -->
        <div v-if="mode !== 'counter' && currentStage === 2" class="flex flex-col gap-5">
          <div
            v-if="!stage1Completed && sellerClub"
            class="p-4 rounded-lg bg-tertiary-container/15 border border-tertiary-container/30 flex items-center gap-3 text-tertiary-container"
          >
            <span class="material-symbols-outlined text-[24px]">lock</span>
            <div class="flex flex-col text-body-sm">
              <strong class="font-bold">{{ t('transfers.negotiation.stageLocked', { stage: t('transfers.stage2Title') }) }}</strong>
              <span>{{ t('transfers.stage2Locked') }}</span>
            </div>
          </div>

          <div class="flex flex-col gap-4">
            <!-- Salary Input -->
            <div class="p-4 rounded-lg bg-surface-container border border-outline-variant flex flex-col gap-2">
              <div class="flex items-center justify-between">
                <span class="text-label-xs uppercase text-outline">{{ t('transfers.salary') }} ({{ t('player.monthly') }})</span>
                <span class="text-label-xs text-outline font-data-mono">
                  {{ t('transfers.negotiation.currentSalary', { value: formatOriginalMoney(toMonthlyWage(player.salary), currencyOfClub(player.clubId)) }) }}
                </span>
              </div>
              <div>
                <MoneyInput
                  v-model="playerMonthlySalary"
                  required
                  class="w-full bg-surface-container-highest border border-outline-variant rounded px-3 py-2 text-headline-sm font-data-mono font-bold text-primary focus:border-primary focus:outline-none"
                />
              </div>
            </div>

            <!-- Contract Length & Squad Role -->
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <!-- Duration -->
              <div class="p-3 rounded-lg bg-surface-container border border-outline-variant flex flex-col gap-1.5">
                <span class="text-label-xs uppercase text-outline">{{ t('transfers.contractYears') }}</span>
                <select
                  v-model.number="contractYears"
                  class="bg-surface-container-highest border border-outline-variant rounded px-2.5 py-1.5 text-body-sm font-data-mono text-on-surface"
                >
                  <option v-for="years in 5" :key="years" :value="years">
                    {{ t('transfers.negotiation.years', { count: years }, years) }}
                  </option>
                </select>
              </div>

              <!-- Squad Role -->
              <div class="p-3 rounded-lg bg-surface-container border border-outline-variant flex flex-col gap-1.5">
                <span class="text-label-xs uppercase text-outline">{{ t('transfers.squadRole') }}</span>
                <select
                  v-model="squadRole"
                  class="bg-surface-container-highest border border-outline-variant rounded px-2.5 py-1.5 text-body-sm font-data-mono text-on-surface font-semibold"
                >
                  <option value="crucial">{{ t('transfers.squadRoleCrucial') }}</option>
                  <option value="important">{{ t('transfers.squadRoleImportant') }}</option>
                  <option value="rotation">{{ t('transfers.squadRoleRotation') }}</option>
                </select>
              </div>
            </div>

            <!-- Player Interest Assessment feedback -->
            <div
              v-if="playerInterestAssessment"
              class="p-3 rounded-lg border text-body-sm font-medium flex items-center gap-2"
              :class="playerInterestAssessment.interested ? 'bg-primary/10 border-primary/40 text-primary' : 'bg-error-container/20 border-error/40 text-error'"
            >
              <span class="material-symbols-outlined text-[18px]">
                {{ playerInterestAssessment.interested ? 'check_circle' : 'cancel' }}
              </span>
              <span>
                {{ playerInterestAssessment.interested ? t('transfers.negotiation.termsAccepted') : t('transfers.negotiation.termsRejected') }}
              </span>
            </div>

            <!-- Final Action Buttons -->
            <div class="flex items-center justify-between pt-3 border-t border-outline-variant/60">
              <span v-if="isFree" class="text-body-sm text-on-surface-variant">
                {{ t('transfers.negotiation.freeAgentDemand', { value: formatMoney(toMonthlyWage(freeAgentDemand)) }) }}
              </span>
              <button
                v-else
                type="button"
                class="px-4 py-2 rounded bg-surface-container hover:bg-surface-container-high text-on-surface text-label-xs uppercase font-bold cursor-pointer"
                @click="currentStage = 1"
              >
                {{ t('transfers.negotiation.backToStage1') }}
              </button>

              <button
                type="button"
                class="px-6 py-2.5 rounded bg-primary-container hover:bg-primary text-on-primary font-headline-sm font-bold text-label-md uppercase tracking-wider transition-all shadow-md active:scale-95 disabled:opacity-50 cursor-pointer"
                :disabled="actionBusy || Boolean(sellerClub && !stage1Completed) || (isFree && !playerInterestAssessment.interested)"
                @click="handleSubmitFinal"
              >
                {{ t('transfers.submitContractTerms') }}
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Modal Footer Telemetry -->
      <footer class="bg-surface-container px-4 sm:px-6 py-3 border-t border-outline-variant flex flex-col sm:flex-row items-center justify-between gap-3 text-xs shrink-0">
        <div class="flex items-center gap-4 text-on-surface-variant flex-wrap">
          <span v-if="!isLoanCounter && offerType === 'permanent'" class="flex items-center gap-1.5">
            <span class="w-2 h-2 rounded-full bg-primary-container"></span>
            <span>{{ t('transfers.negotiation.downpayment') }} <strong class="text-primary font-data-mono">{{ dealMoney(isFree ? 0 : downpayment) }}</strong></span>
          </span>
          <span v-if="mode !== 'counter'" class="flex items-center gap-1.5">
            <span class="w-2 h-2 rounded-full bg-secondary"></span>
            <span>{{ t('transfers.negotiation.salary') }} <strong class="text-on-surface font-data-mono">{{ formatMoney(playerMonthlySalary) }}{{ t('player.monthly') }}</strong></span>
          </span>
          <span v-else-if="!isLoanCounter" class="flex items-center gap-1.5">
            <span class="w-2 h-2 rounded-full bg-secondary"></span>
            <span>{{ t('transfers.negotiation.sellOn') }} <strong class="text-on-surface font-data-mono">{{ sellOnPercent }}%</strong></span>
          </span>
        </div>

        <div class="flex items-center gap-2">
          <button
            type="button"
            class="px-3 py-1.5 rounded bg-surface-container-high border border-outline-variant text-on-surface hover:text-error text-label-xs font-label-xs uppercase cursor-pointer"
            @click="emit('close')"
          >
            {{ t('common.cancel') }}
          </button>
        </div>
      </footer>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { usePaymentPlan } from '@/composables/usePaymentPlan'
import { useTransferBudget } from '@/composables/useTransferBudget'
import TransferClauseFields from '@/components/transfer/TransferClauseFields.vue'
import LoanTermsFields from '@/components/transfer/LoanTermsFields.vue'
import BaseButton from '@/components/base/BaseButton.vue'
import {
  buildLoanDeal,
  type CounterTerms,
  type LoanTerms,
  type OfferTerms,
} from '@/utils/transferTerms'
import TransferBudgetCheck from '@/components/transfer/TransferBudgetCheck.vue'
import { useI18n } from 'vue-i18n'
import type { Player, Club, TransferBonuses, TransferOffer } from '@eleven/shared-types'
import {
  buyerAcceptsCounter,
  createDefaultPaymentSchedule,
  evaluateFreeAgentOffer,
  evaluateLoanOffer,
  evaluatePlayerInterest,
  forecastFeeResponse,
  getFreeAgentDemand,
  getOfferWorth,
  isBorrowed,
  isFreeAgent,
  obligationSchedule,
  negotiationCurrency,
  type FeeForecast,
} from '@eleven/simulation-engine'
import { useTransferStore } from '@/stores/useTransferStore'
import MoneyInput from '@/components/app/MoneyInput.vue'
import PlayerPhoto from '@/components/app/PlayerPhoto.vue'
import PositionBadge from '@/components/app/PositionBadge.vue'
import CountryFlag from '@/components/app/CountryFlag.vue'
import ClubCrest from '@/components/app/ClubCrest.vue'
import { calculatePlayerOverall, primaryPosition } from '@/utils/playerPositions'
import { toMonthlyWage, toWeeklyWage } from '@/utils/gameText'
import { currencyOfClub, formatMoney, formatOriginalMoney } from '@/utils/money'

const props = withDefaults(
  defineProps<{
    mode?: 'outgoing' | 'counter'
    player: Player
    sellerClub?: Club | null
    buyerClub: Club
    incomingOffer?: TransferOffer | null
    actionBusy: boolean
    modalError?: string
    currentDate: string
    initialType?: 'permanent' | 'loan'
  }>(),
  {
    mode: 'outgoing',
    sellerClub: null,
    incomingOffer: null,
    modalError: '',
    initialType: 'permanent',
  },
)

const emit = defineEmits<{
  close: []
  submit: [terms: OfferTerms]
  'submit-counter': [terms: CounterTerms]
}>()

const { t } = useI18n()

/** Clubs of different currencies negotiate in euros; the wages are in the one of the buyer. */
const dealCurrency = computed(() => negotiationCurrency(props.buyerClub, props.sellerClub))
const dealMoney = (euros: number) => formatOriginalMoney(euros, dealCurrency.value)

const isFree = computed(() => props.mode !== 'counter' && isFreeAgent(props.player))
const freeAgentDemand = computed(() =>
  getFreeAgentDemand(props.player, props.buyerClub, props.currentDate),
)

// Stepper state
const currentStage = ref<1 | 2>(props.sellerClub ? 1 : 2)
const stage1Completed = ref<boolean>(!props.sellerClub)

// Feedback state when offer/counter is dispatched
const dispatchedFeedback = ref<{
  type: 'offer' | 'counter'
  delayHours: number
  date: string
} | null>(null)

// Initial values depending on mode
const initialFee = props.mode === 'counter'
  ? Math.round(props.incomingOffer?.fee ? props.incomingOffer.fee * 1.25 : (props.player.value || 1000000))
  : Math.round(props.player.value || 1000000)

/** The player is already here on loan: he may be bought, or stay for longer. */
const loanInProgress = computed(() =>
  props.mode !== 'counter' && isBorrowed(props.player) && props.player.clubId === props.buyerClub.id
    ? props.player.loan
    : undefined,
)
const isLoanCounter = computed(
  () => props.mode === 'counter' && props.incomingOffer?.type === 'loan',
)

const offerType = ref<'permanent' | 'loan'>(props.initialType)
const offerFee = ref<number>(initialFee)
const plan = usePaymentPlan(offerFee, () => props.currentDate)
const { downpayment, rows: scheduleRows, remainder: installmentRemainder } = plan
const { checkSchedule } = useTransferBudget()
const transferStore = useTransferStore()
const budgetYears = computed(() =>
  checkSchedule(
    scheduleRows.value.length > 0
      ? plan.toSchedule()
      : createDefaultPaymentSchedule(offerFee.value, props.currentDate),
  ),
)
const fitsBudget = computed(() => budgetYears.value.every((item) => item.fits))
const loanTerms = ref<LoanTerms>({
  months: 12,
  salaryShare:
    props.incomingOffer?.loan?.salaryShare ??
    (loanInProgress.value?.wageSharePercentage ?? 100) / 100,
  ...(props.incomingOffer?.loan?.purchase
    ? { purchase: { ...props.incomingOffer.loan.purchase } }
    : {}),
  noEarlyReturn: false,
})
const loanDeal = computed(() =>
  buildLoanDeal(props.player, props.buyerClub.id, loanTerms.value, props.currentDate),
)
const loanForecast = computed<FeeForecast>(() => {
  if (!props.sellerClub) return 'rejected'
  const offer = { type: 'loan', fee: 0, loan: loanDeal.value } as TransferOffer
  const { decision } = evaluateLoanOffer(offer, props.player, props.sellerClub)
  return decision === 'pending' ? 'countered' : decision
})
/** Only a purchase that is certain takes from the budget. */
const loanBudgetYears = computed(() =>
  loanTerms.value.purchase?.type === 'obligation'
    ? checkSchedule(obligationSchedule(loanTerms.value.purchase, loanDeal.value.endDate, 'loan'))
    : [],
)
const canSend = computed(() => {
  if (offerType.value === 'permanent') return plan.isBalanced.value && fitsBudget.value
  const { purchase } = loanTerms.value
  return (!purchase || purchase.fee > 0) && loanBudgetYears.value.every((item) => item.fits)
})
/** The terms of a loan that the manager may ask of who wants his player. */
const counterLoan = computed(() => ({
  salaryShare: loanTerms.value.salaryShare,
  ...(loanTerms.value.purchase ? { purchase: { ...loanTerms.value.purchase } } : {}),
}))
const sellOnPercent = ref<number>(props.incomingOffer?.sellOnClause ?? 0)
const bonuses = ref<TransferBonuses>({
  championsLeague: props.incomingOffer?.bonuses?.championsLeague ?? false,
  goals15: props.incomingOffer?.bonuses?.goals15 ?? false,
})

// Stage 2 fields
const playerMonthlySalary = ref<number>(
  isFree.value
    ? toMonthlyWage(freeAgentDemand.value)
    : Math.max(2000, Math.round(toMonthlyWage(props.player.salary) * 1.15)),
)
const contractYears = ref<number>(3)
const squadRole = ref<string>('crucial')

const playerOverall = computed(() => Math.round(calculatePlayerOverall(props.player)))
const primaryPos = computed(() => primaryPosition(props.player) ?? props.player.positions[0]?.code ?? '—')

const displaySellerClub = computed(() => {
  return props.mode === 'counter' ? props.sellerClub : props.sellerClub
})

const remainingPatienceDays = computed(() => {
  if (props.incomingOffer?.responseDeadline && props.currentDate) {
    const diff = new Date(props.incomingOffer.responseDeadline).getTime() - new Date(props.currentDate).getTime()
    return Math.max(0, Math.ceil(diff / (24 * 3600 * 1000)))
  }
  return props.incomingOffer?.patienceDays ?? null
})

const counterDiffPercent = computed(() => {
  const base = props.incomingOffer?.fee ?? props.player.value
  if (!base) return '+0'
  const diff = Math.round(((offerFee.value - base) / base) * 100)
  return diff >= 0 ? `+${diff}` : `${diff}`
})

const clauses = computed(() => ({
  bonuses: { ...bonuses.value },
  sellOnClause: sellOnPercent.value,
}))

const feeForecast = computed<FeeForecast>(() => {
  if (isLoanCounter.value && props.incomingOffer?.loan) {
    const { incomingOffer } = props
    const agreed = { ...props.incomingOffer.loan }
    delete agreed.purchase
    const offer: TransferOffer = {
      ...incomingOffer,
      originalTerms: { fee: 0, loan: props.incomingOffer.loan },
      loan: { ...agreed, ...counterLoan.value },
    }
    return buyerAcceptsCounter(props.buyerClub, transferStore.obligations, offer, props.player)
      ? 'accepted'
      : 'rejected'
  }
  if (props.mode === 'counter' && props.incomingOffer) {
    const schedule = plan.toSchedule()
    const offer: TransferOffer = {
      ...props.incomingOffer,
      ...clauses.value,
      fee: offerFee.value,
    }
    delete offer.paymentSchedule
    if (schedule.length > 0) offer.paymentSchedule = schedule
    return buyerAcceptsCounter(props.buyerClub, transferStore.obligations, offer, props.player)
      ? 'accepted'
      : 'rejected'
  }
  if (!props.sellerClub) return 'accepted'
  const worth = getOfferWorth(
    { fee: offerFee.value, ...clauses.value },
    props.player,
    props.sellerClub,
    props.buyerClub,
  )
  return forecastFeeResponse(worth, props.player, props.sellerClub)
})

const FORECAST_CLASSES = {
  accepted: 'bg-primary/20 text-primary border-primary/30',
  countered: 'bg-tertiary-container/20 text-tertiary-container border-tertiary-container/30',
  rejected: 'bg-error-container/20 text-error border-error/30',
} as const satisfies Record<FeeForecast, string>

/** Slider limits in round steps that fit both a reserve and a star. */
function feeRange(base: number, from: number, to: number) {
  const step = Math.max(1, 10 ** (Math.floor(Math.log10(Math.max(1, base))) - 2))
  const round = (fee: number) => Math.round(fee / step) * step
  return { min: round(base * from), max: round(base * to), step }
}

const outgoingRange = computed(() => feeRange(props.player.value, 0.4, 1.8))
const counterRange = computed(() =>
  feeRange(props.incomingOffer?.fee ?? props.player.value, 0.8, 2.2),
)

function handleSendOfferToClub(): void {
  // Delays response between 1 hour and 3 days (1 to 72 hours)
  const delayHours = Math.floor(Math.random() * 71) + 1
  const responseScheduledDate = new Date(new Date(props.currentDate).getTime() + delayHours * 3600 * 1000).toISOString()

  const finalSchedule = offerType.value === 'permanent' ? plan.toSchedule() : []

  dispatchedFeedback.value = {
    type: 'offer',
    delayHours,
    date: responseScheduledDate,
  }

  emit('submit', {
    type: offerType.value,
    // The loan terms have no fee, only the share of the wages
    fee: offerType.value === 'loan' ? 0 : offerFee.value,
    salary: toWeeklyWage(playerMonthlySalary.value),
    ...(offerType.value === 'loan' ? { loan: loanTerms.value } : {}),
    schedule: finalSchedule,
    contractYears: contractYears.value,
    squadRole: squadRole.value,
    ...(offerType.value === 'permanent' && !isFree.value ? clauses.value : {}),
  })
}

function handleSendCounterOffer(): void {
  if (!props.incomingOffer) return
  // Delays response between 1 hour and 3 days (1 to 72 hours)
  const delayHours = Math.floor(Math.random() * 71) + 1
  const responseScheduledDate = new Date(new Date(props.currentDate).getTime() + delayHours * 3600 * 1000).toISOString()

  dispatchedFeedback.value = {
    type: 'counter',
    delayHours,
    date: responseScheduledDate,
  }

  if (isLoanCounter.value) {
    emit('submit-counter', {
      offerId: props.incomingOffer.id,
      fee: props.incomingOffer.fee,
      loan: counterLoan.value,
      responseScheduledDate,
      delayHours,
    })
    return
  }

  emit('submit-counter', {
    offerId: props.incomingOffer.id,
    fee: offerFee.value,
    downpayment: downpayment.value,
    schedule: plan.toSchedule(),
    ...clauses.value,
    responseScheduledDate,
    delayHours,
  })
}

const playerInterestAssessment = computed(() => {
  const weeklyOfferedSalary = toWeeklyWage(playerMonthlySalary.value)
  if (isFree.value) {
    const terms = evaluateFreeAgentOffer(
      props.player,
      props.buyerClub,
      weeklyOfferedSalary,
      contractYears.value,
      props.currentDate,
    )
    return { interested: terms.accepted }
  }
  return evaluatePlayerInterest(props.player, props.buyerClub, weeklyOfferedSalary)
})

function handleSubmitFinal(): void {
  const weeklyOfferedSalary = toWeeklyWage(playerMonthlySalary.value)
  const hasFee = offerType.value === 'permanent' && !isFree.value

  emit('submit', {
    type: offerType.value,
    // There is no fee in a loan, only the share of the wages, nor for a player without a club
    fee: hasFee ? offerFee.value : 0,
    salary: weeklyOfferedSalary,
    ...(offerType.value === 'loan' ? { loan: loanTerms.value } : {}),
    schedule: hasFee ? plan.toSchedule() : [],
    ...(hasFee ? { bonuses: { ...bonuses.value } } : {}),
    contractYears: contractYears.value,
    squadRole: squadRole.value,
    ...(offerType.value === 'permanent' && !isFree.value ? clauses.value : {}),
  })
}
</script>
