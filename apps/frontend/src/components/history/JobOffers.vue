<template>
  <div class="flex flex-col gap-4">
    <div
      v-if="dismissal"
      class="flex gap-3 p-4 rounded-xl bg-error-container/20 border border-error/40 text-on-surface"
      role="alert"
    >
      <span class="material-symbols-outlined text-error">work_off</span>
      <div class="flex flex-col gap-1">
        <strong class="text-sm">
          {{ t('history.jobs.dismissed', { club: clubs.get(dismissal.clubId)?.name ?? '' }) }}
        </strong>
        <span class="text-xs text-on-surface-variant">{{ t('history.jobs.dismissedHint') }}</span>
      </div>
    </div>
    <p v-else class="text-sm text-on-surface-variant">{{ t('history.jobs.hint') }}</p>
    <p
      v-if="offers.length === 0"
      class="bg-surface-container-low rounded-xl border border-outline-variant/15 p-10 text-center text-sm text-on-surface-variant"
    >
      {{ t('history.jobs.empty') }}
    </p>
    <div v-else class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
      <article
        v-for="offer in offers"
        :key="offer.clubId"
        class="bg-surface-container-low rounded-xl border border-outline-variant/15 shadow-sm p-4 flex flex-col gap-3"
      >
        <header class="flex items-center gap-3">
          <ClubCrest :club="clubs.get(offer.clubId)" :club-id="offer.clubId" :size="40" />
          <RouterLink
            :to="{ name: 'club', params: { id: offer.clubId } }"
            class="font-semibold text-on-surface hover:text-primary"
          >
            {{ offer.clubName }}
          </RouterLink>
        </header>
        <p class="text-xs text-on-surface-variant">{{ translate(offer.reason) }}</p>
        <FactList
          :facts="[
            { label: t('history.career.league'), value: leagueNames.get(offer.clubId) ?? '—' },
            { label: t('history.jobs.reputation'), value: String(offer.reputation) },
            { label: t('history.jobs.budget'), value: budgetOf(offer) },
          ]"
        />
        <BaseButton class="mt-auto" :disabled="busy" @click="chosen = offer">
          {{ t('history.takeOver') }}
        </BaseButton>
      </article>
    </div>
    <ConfirmDialog
      v-if="chosen"
      :title="t('history.jobs.confirmTitle', { club: chosen.clubName })"
      :message="t('history.jobs.confirmMessage')"
      :confirm-label="t('history.takeOver')"
      :busy="busy"
      @confirm="$emit('accept', chosen.clubId)"
      @cancel="chosen = null"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { Club, ManagerDismissal, ManagerJobOffer } from '@eleven/shared-types'
import { currencyOfCountry } from '@eleven/simulation-engine'
import ClubCrest from '@/components/app/ClubCrest.vue'
import ConfirmDialog from '@/components/app/ConfirmDialog.vue'
import BaseButton from '@/components/base/BaseButton.vue'
import FactList from '@/components/finances/FactList.vue'
import { translate } from '@/utils/gameText'
import { formatOriginalMoney } from '@/utils/money'

const props = defineProps<{
  offers: ManagerJobOffer[]
  clubs: Map<string, Club>
  leagueNames: Map<string, string>
  busy: boolean
  dismissal?: ManagerDismissal | undefined
}>()
defineEmits<{ accept: [clubId: string] }>()

const { t } = useI18n()

/** In the currency that the new club uses. */
const budgetOf = ({ clubId, budget }: ManagerJobOffer) =>
  formatOriginalMoney(budget, currencyOfCountry(props.clubs.get(clubId)?.countryCode))

const chosen = ref<ManagerJobOffer | null>(null)
watch(
  () => props.offers,
  () => (chosen.value = null),
)
</script>
