<template>
  <div class="flex flex-col gap-4 my-2 relative z-10">
    <!-- NARRATIVE PROPOSAL OVERVIEW (Before Player Snapshot & Financial Breakdown) -->
    <div class="bg-surface-container rounded-2xl p-5 border border-outline-variant/15 flex flex-col gap-4 shadow-sm">
      <div class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-outline-variant/10">
        <!-- Proposing Club Header with Crest -->
        <div class="flex items-center gap-3.5 min-w-0">
          <RouterLink
            v-if="proposingClub"
            :to="{ name: 'club', params: { id: proposingClub.id } }"
            class="relative shrink-0 hover:ring-2 hover:ring-primary rounded-xl transition-all"
            :title="proposingClub.name"
          >
            <ClubCrest :club="proposingClub" :club-id="proposingClub.id" :size="48" />
          </RouterLink>
          <div v-else class="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
            <span class="material-symbols-outlined text-[24px]">shield</span>
          </div>

          <div class="flex flex-col min-w-0">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="font-label-xs text-[10px] text-outline uppercase tracking-wider font-bold">
                {{ t('inbox.proposalOverview.badge') }}
              </span>
            </div>
            <RouterLink
              v-if="proposingClub"
              :to="{ name: 'club', params: { id: proposingClub.id } }"
              class="font-headline-sm text-base text-on-surface hover:text-primary font-bold truncate transition-colors"
            >
              {{ proposingClub.name }}
            </RouterLink>
            <span v-else class="font-headline-sm text-base text-on-surface font-bold">
              {{ clubNameFallback }}
            </span>
          </div>
        </div>

        <!-- Total Offer Badge & Patience Pill -->
        <div class="flex flex-col items-end gap-1.5">
          <div class="flex flex-col items-end">
            <span class="font-label-xs text-[10px] text-outline uppercase tracking-wider font-semibold">
              {{ t('inbox.financialBreakdown.title') }}
            </span>
            <span class="font-headline-lg text-xl lg:text-2xl text-primary font-extrabold tracking-tight">
              € {{ formatMillion(totalOfferAmount) }}M
            </span>
          </div>

          <div
            v-if="remainingPatienceDays !== null && !isAccepted && !isRejected"
            class="px-2.5 py-0.5 rounded-full text-[11px] font-data-mono font-bold flex items-center gap-1"
            :class="remainingPatienceDays <= 2 ? 'bg-error/20 text-error border border-error/30' : 'bg-amber-500/15 text-tertiary-container border border-amber-500/30'"
          >
            <span class="material-symbols-outlined text-[14px]">schedule</span>
            <span>{{ t('inbox.proposalOverview.patienceRemaining', { days: remainingPatienceDays }) }}</span>
          </div>
        </div>
      </div>

      <!-- Narrative Dispatch Text -->
      <div class="p-3.5 rounded-xl bg-surface-container-low text-xs lg:text-sm text-on-surface leading-relaxed border border-outline-variant/10">
        <p>
          {{ t('inbox.proposalOverview.narrative', {
            club: proposingClub?.name ?? clubNameFallback,
            player: player?.name ?? t('inbox.playerCard.title'),
            age: player?.age ?? 24,
            position: playerPositionLabel,
            fixed: formatMillion(fixedFeeAmount),
            bonus: formatMillion(bonusAmount),
          }) }}
        </p>
      </div>
    </div>

    <div class="grid grid-cols-1 md:grid-cols-12 gap-4">
      <!-- Player Snapshot Card (5 cols) -->
      <div class="md:col-span-5 bg-surface-container rounded-xl p-4 flex flex-col justify-between shadow-sm border border-outline-variant/15">
        <div>
          <div class="flex items-center justify-between mb-3">
            <span class="font-label-xs text-[10px] uppercase tracking-wider text-outline font-bold">
              {{ t('inbox.playerCard.title') }}
            </span>
            <span class="px-2 py-0.5 rounded-full bg-surface-container-highest text-tertiary font-label-xs text-[10px]">
              {{ t('inbox.playerCard.tacticalReserve') }}
            </span>
          </div>

          <div class="flex items-center gap-3 mb-4">
            <RouterLink
              v-if="player"
              :to="{ name: 'player', params: { id: player.id } }"
              class="relative w-14 h-14 rounded-xl bg-surface-container-highest overflow-hidden flex items-center justify-center shrink-0 hover:ring-2 hover:ring-primary transition-all"
            >
              <PlayerPhoto :player-id="player.id" :name="player.name" :size="56" />
            </RouterLink>
            <div class="flex flex-col min-w-0">
              <RouterLink
                v-if="player"
                :to="{ name: 'player', params: { id: player.id } }"
                class="font-headline-sm text-base text-on-surface truncate font-semibold hover:text-primary hover:underline transition-colors"
              >
                {{ player.name }}
              </RouterLink>
              <div v-if="player" class="flex items-center gap-1.5 flex-wrap mt-0.5">
                <PositionBadge :position="playerPositionLabel" size="xs" />
                <CountryFlag :country="player.nationality" />
                <span class="font-label-xs text-xs text-on-surface-variant">
                  {{ t('squad.kpi.ageYears', { age: player.age }) }}
                </span>
              </div>
              <div v-if="player" class="flex items-center gap-1 mt-0.5">
                <span class="w-1.5 h-1.5 rounded-full bg-primary" />
                <span class="font-data-mono text-[11px] text-primary">
                  {{ t('inbox.playerCard.condition', { pct: Math.round(player.fitness ?? 95) }) }}
                </span>
              </div>
            </div>
          </div>

          <div v-if="player" class="grid grid-cols-2 gap-2 bg-surface-container-lowest p-2.5 rounded-lg mb-3">
            <div>
              <span class="font-label-xs text-[10px] text-outline block">
                {{ t('inbox.playerCard.marketValue') }}
              </span>
              <span class="font-data-mono text-xs text-tertiary font-bold">
                € {{ formatMillion(player.value ?? 15000000) }}M
              </span>
            </div>
            <div>
              <span class="font-label-xs text-[10px] text-outline block">
                {{ t('inbox.playerCard.currentSalary') }}
              </span>
              <span class="font-data-mono text-xs text-on-surface">
                R$ {{ formatThousand((player.salary ?? 25000) * 4) }}/mês
              </span>
            </div>
            <div>
              <span class="font-label-xs text-[10px] text-outline block">
                {{ t('inbox.playerCard.contractUntil') }}
              </span>
              <span class="font-data-mono text-xs text-on-surface">
                {{ formatCleanContract(player.contractUntil) }}
              </span>
            </div>
            <div>
              <span class="font-label-xs text-[10px] text-outline block">
                {{ t('inbox.playerCard.matchesSeason', { season: seasonLabel }) }}
              </span>
              <span class="font-data-mono text-xs text-on-surface">
                {{ seasonAppearances }}
              </span>
            </div>
          </div>
        </div>

        <!-- Mini Radar Visual -->
        <div v-if="player" class="bg-surface-container-low p-2 rounded-lg flex items-center justify-between">
          <div class="flex items-center gap-2">
            <svg class="w-8 h-8 text-primary" viewBox="0 0 36 36">
              <path
                class="text-primary"
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                fill="none"
                stroke="currentColor"
                stroke-dasharray="82, 100"
                stroke-width="3"
              />
            </svg>
            <div class="flex flex-col">
              <span class="font-label-xs text-[10px] text-on-surface font-bold">
                {{ t('inbox.playerCard.tacticalIndex') }}
              </span>
              <span class="font-label-xs text-[9px] text-outline">
                {{ t('inbox.playerCard.tacticalFocus') }}
              </span>
            </div>
          </div>
          <span class="font-data-mono text-base text-primary font-bold">
            {{ Math.round(player.attributes?.technique ?? 80) }}/100
          </span>
        </div>
      </div>

      <!-- Financial Breakdown & Board Impact (7 cols) -->
      <div class="md:col-span-7 bg-surface-container rounded-xl p-4 flex flex-col justify-between shadow-sm border border-outline-variant/15">
        <div>
          <div class="flex items-center justify-between mb-2">
            <span class="font-label-xs text-[10px] uppercase tracking-wider text-outline font-bold">
              {{ t('inbox.financialBreakdown.title') }}
            </span>
            <span class="font-data-mono text-base text-primary font-bold">
              € {{ formatMillion(totalOfferAmount) }}M
            </span>
          </div>

          <!-- Financial Table Detail -->
          <div class="flex flex-col gap-1.5 mt-2">
            <div class="flex items-center justify-between p-2 rounded-lg bg-surface-container-high/60">
              <div class="flex items-center gap-2">
                <span class="material-symbols-outlined text-[16px] text-primary">payments</span>
                <span class="font-body-sm text-xs text-on-surface">
                  {{ t('inbox.financialBreakdown.fixedFee') }}
                </span>
              </div>
              <span class="font-data-mono text-xs text-primary font-bold">
                € {{ formatMillion(fixedFeeAmount) }}M
              </span>
            </div>

            <div class="flex items-center justify-between p-2 rounded-lg bg-surface-container-high/60">
              <div class="flex items-center gap-2">
                <span class="material-symbols-outlined text-[16px] text-secondary">military_tech</span>
                <span class="font-body-sm text-xs text-on-surface">
                  {{ t('inbox.financialBreakdown.performanceBonus') }}
                </span>
              </div>
              <span class="font-data-mono text-xs text-secondary font-bold">
                € {{ formatMillion(bonusAmount) }}M
              </span>
            </div>

            <div class="flex items-center justify-between p-2 rounded-lg bg-surface-container-high/60">
              <div class="flex items-center gap-2">
                <span class="material-symbols-outlined text-[16px] text-tertiary">percent</span>
                <span class="font-body-sm text-xs text-on-surface">
                  {{ t('inbox.financialBreakdown.sellOnClause') }}
                </span>
              </div>
              <span class="font-data-mono text-xs text-tertiary font-bold">15%</span>
            </div>
          </div>

          <!-- Budget Feedback Metric -->
          <div class="mt-3 p-2.5 rounded-lg bg-surface-container-lowest flex items-center justify-between">
            <div class="flex items-center gap-2">
              <span class="material-symbols-outlined text-primary text-[20px]">trending_up</span>
              <div class="flex flex-col">
                <span class="font-label-md text-xs text-on-surface">
                  {{ t('inbox.financialBreakdown.immediateImpact') }}
                </span>
                <span class="font-label-xs text-[10px] text-outline">
                  {{ t('inbox.financialBreakdown.impactSubtitle') }}
                </span>
              </div>
            </div>
            <span class="font-data-mono text-xs text-primary font-bold">
              {{ t('inbox.financialBreakdown.netAmount', { amount: `€ ${formatMillion(fixedFeeAmount * 0.9)}M` }) }}
            </span>
          </div>
        </div>

        <!-- Coach / Board Advice Box -->
        <div class="mt-3 p-2.5 rounded-lg bg-surface-container-high flex items-start gap-2.5 border border-outline-variant/10">
          <div class="w-7 h-7 rounded-full bg-primary/20 flex items-center justify-center shrink-0 mt-0.5">
            <span class="material-symbols-outlined text-primary text-[18px]">psychology</span>
          </div>
          <div class="flex flex-col">
            <span class="font-label-md text-xs text-on-surface font-bold">
              {{ t('inbox.staffAdvice.title') }}
            </span>
            <p class="font-body-sm text-xs text-on-surface-variant italic">
              "{{ t('inbox.staffAdvice.defaultRecommendation') }}"
            </p>
          </div>
        </div>
      </div>
    </div>

    <!-- Alert / Feedback Banner if Board Opinion or Decision Deferred -->
    <div
      v-if="statusFeedback"
      class="p-3 rounded-xl bg-primary/10 border border-primary/30 text-xs text-primary flex items-center gap-2"
    >
      <span class="material-symbols-outlined text-[18px]">info</span>
      <span>{{ statusFeedback }}</span>
    </div>

    <!-- Proposal Resolved Status Banner (Replaces action buttons completely when accepted/rejected) -->
    <div
      v-if="isAccepted"
      class="p-4 rounded-xl bg-primary/10 border border-primary/30 flex items-center justify-between"
    >
      <div class="flex items-center gap-3">
        <div class="w-9 h-9 rounded-xl bg-primary/20 text-primary flex items-center justify-center font-bold">
          <span class="material-symbols-outlined text-[22px]">check_circle</span>
        </div>
        <div class="flex flex-col">
          <span class="font-headline-sm text-sm text-primary font-bold">
            {{ t('inbox.proposalStatus.acceptedTitle') }}
          </span>
          <span class="font-body-sm text-xs text-on-surface-variant">
            {{ t('inbox.proposalStatus.acceptedDesc') }}
          </span>
        </div>
      </div>
      <span class="px-3 py-1 rounded-full bg-primary text-on-primary font-label-xs text-xs font-bold uppercase tracking-wider">
        {{ t('inbox.proposalStatus.statusAccepted') }}
      </span>
    </div>

    <div
      v-else-if="isRejected"
      class="p-4 rounded-xl bg-error/10 border border-error/30 flex items-center justify-between"
    >
      <div class="flex items-center gap-3">
        <div class="w-9 h-9 rounded-xl bg-error/20 text-error flex items-center justify-center font-bold">
          <span class="material-symbols-outlined text-[22px]">cancel</span>
        </div>
        <div class="flex flex-col">
          <span class="font-headline-sm text-sm text-error font-bold">
            {{ t('inbox.proposalStatus.rejectedTitle') }}
          </span>
          <span class="font-body-sm text-xs text-on-surface-variant">
            {{ t('inbox.proposalStatus.rejectedDesc') }}
          </span>
        </div>
      </div>
      <span class="px-3 py-1 rounded-full bg-error text-on-error font-label-xs text-xs font-bold uppercase tracking-wider">
        {{ t('inbox.proposalStatus.statusRejected') }}
      </span>
    </div>

    <!-- Proposal Action Buttons Bar (strictly NO "Acessar página relacionada", only Negociar) -->
    <div
      v-else
      class="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-outline-variant/15"
    >
      <div class="flex items-center gap-2">
        <button
          type="button"
          class="px-3 py-2 rounded-xl bg-surface-container-high hover:bg-surface-container-highest text-on-surface-variant hover:text-on-surface font-label-md text-xs transition-all flex items-center gap-1.5 cursor-pointer"
          @click="requestBoardOpinion"
        >
          <span class="material-symbols-outlined text-[18px]">account_balance</span>
          {{ t('inbox.actions.askBoard') }}
        </button>
        <button
          type="button"
          class="px-3 py-2 rounded-xl bg-surface-container-high hover:bg-surface-container-highest text-on-surface-variant hover:text-on-surface font-label-md text-xs transition-all flex items-center gap-1.5 cursor-pointer"
          @click="deferDecision"
        >
          <span class="material-symbols-outlined text-[18px]">tune</span>
          {{ t('inbox.actions.postponeDecision') }}
        </button>
      </div>

      <div class="flex items-center gap-2.5">
        <button
          type="button"
          class="px-4 py-2 rounded-xl bg-surface-container-highest hover:bg-error/20 text-on-surface hover:text-error font-headline-sm text-xs transition-all flex items-center gap-1.5 cursor-pointer"
          @click="$emit('reject')"
        >
          <span class="material-symbols-outlined text-[18px]">close</span>
          {{ t('inbox.actions.rejectOffer') }}
        </button>

        <button
          type="button"
          class="px-4 py-2 rounded-xl bg-surface-container-highest hover:bg-secondary-container/20 text-secondary font-headline-sm text-xs transition-all flex items-center gap-1.5 cursor-pointer"
          @click="$emit('negotiate')"
        >
          <span class="material-symbols-outlined text-[18px]">sync_alt</span>
          {{ t('inbox.actions.negotiate') }}
        </button>

        <button
          type="button"
          class="px-5 py-2.5 rounded-xl bg-primary hover:bg-primary-container text-on-primary font-headline-sm text-xs uppercase tracking-wider transition-all duration-200 shadow-[0_0_16px_rgba(0,230,118,0.35)] hover:shadow-[0_0_24px_rgba(0,230,118,0.55)] flex items-center gap-2 cursor-pointer font-bold"
          @click="$emit('accept')"
        >
          <span class="material-symbols-outlined text-[20px]">check_circle</span>
          {{ t('inbox.actions.acceptOffer', { amount: `€ ${formatMillion(totalOfferAmount)}M` }) }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'
import PlayerPhoto from '@/components/app/PlayerPhoto.vue'
import ClubCrest from '@/components/app/ClubCrest.vue'
import PositionBadge from '@/components/app/PositionBadge.vue'
import CountryFlag from '@/components/app/CountryFlag.vue'
import inboxRepo from '@/db/repositories/inboxRepo'
import { primaryPosition } from '@/utils/playerPositions'
import type { Club, InboxMessage, Player, TransferOffer } from '@eleven/shared-types'

const props = defineProps<{
  message: InboxMessage
  player: Player | null
  proposingClub?: Club | null
  transferOffer?: TransferOffer | null
  seasonLabel: string
  currentDate?: string | undefined
}>()

const emit = defineEmits<{
  (e: 'accept'): void
  (e: 'reject'): void
  (e: 'negotiate'): void
  (e: 'defer'): void
}>()

const { t } = useI18n()
const statusFeedback = ref<string | null>(null)

const isAccepted = computed(() => props.message.selectedOptionId === 'accepted')
const isRejected = computed(() => props.message.selectedOptionId === 'rejected')
const isDeferred = computed(() => props.message.selectedOptionId === 'deferred')

const remainingPatienceDays = computed(() => {
  if (props.transferOffer?.responseDeadline && props.currentDate) {
    const diff = new Date(props.transferOffer.responseDeadline).getTime() - new Date(props.currentDate).getTime()
    return Math.max(0, Math.ceil(diff / (24 * 3600 * 1000)))
  }
  return props.transferOffer?.patienceDays ?? null
})

const isExpired = computed(() => {
  return (
    props.transferOffer?.status === 'rejected' &&
    (props.transferOffer?.responseReason?.toLowerCase().includes('paciência') ||
      props.transferOffer?.responseReason?.toLowerCase().includes('expirada'))
  )
})

const clubNameFallback = computed(() => {
  if (props.proposingClub?.name) return props.proposingClub.name
  const sub = props.message.subtitle || ''
  if (sub.includes('→')) return sub.split('→')[0]?.trim() ?? ''
  return t('inbox.playerCard.title')
})

const seasonAppearances = computed(() =>
  (props.player?.history ?? [])
    .filter((entry) => entry.seasonId === props.seasonLabel)
    .reduce((total, entry) => total + entry.appearances, 0),
)

const playerPositionLabel = computed(() => {
  return props.player ? primaryPosition(props.player) : 'ATA'
})

const fixedFeeAmount = computed(() => {
  if (props.transferOffer?.fee) {
    return Math.round(props.transferOffer.fee)
  }
  const base = props.player?.value ?? 15000000
  return Math.round(base)
})

const bonusAmount = computed(() => {
  return Math.round(fixedFeeAmount.value * 0.2)
})

const totalOfferAmount = computed(() => {
  return fixedFeeAmount.value + bonusAmount.value
})

function formatMillion(val: number): string {
  return (val / 1_000_000).toFixed(1)
}

function formatThousand(val: number): string {
  return (val / 1_000).toFixed(0)
}

function formatCleanContract(iso?: string): string {
  if (!iso) return t('squad.until', { date: 'Jun 2028' })
  try {
    const dt = new Date(iso)
    return t('squad.until', { date: dt.toLocaleDateString([], { month: 'short', year: 'numeric' }) })
  } catch {
    return iso
  }
}

function requestBoardOpinion(): void {
  statusFeedback.value = t('inbox.actions.opinionReceived')
}

function deferDecision(): void {
  emit('defer')
  statusFeedback.value = t('inbox.actions.decisionDeferred')
}
</script>
