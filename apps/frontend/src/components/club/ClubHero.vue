<template>
  <header
    class="flex flex-wrap items-center gap-5 p-5 bg-surface-container-low rounded-xl border border-outline-variant/15 shadow-sm"
  >
    <ClubCrest :club="club" :club-id="club.id" :size="72" />
    <div class="flex flex-col gap-1 min-w-0 flex-1">
      <h1 class="font-headline-lg text-2xl lg:text-3xl text-on-surface tracking-tight font-semibold">
        {{ club.name }}
      </h1>
      <p class="text-sm text-on-surface-variant">
        {{ club.stadium.name }}
        ({{ t('clubView.seats', { seats: club.stadium.capacity.toLocaleString(locale) }) }})
      </p>
      <ul class="flex flex-wrap gap-2 mt-2 text-xs text-on-surface">
        <li v-for="fact in facts" :key="fact" class="px-2.5 py-1 rounded-lg bg-surface-container-high">
          {{ fact }}
        </li>
      </ul>
    </div>
  </header>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Club } from '@eleven/shared-types'
import { currencyOfCountry } from '@eleven/simulation-engine'
import ClubCrest from '@/components/app/ClubCrest.vue'
import { formatMonthlyWage } from '@/utils/gameText'
import { formatOriginalMoney } from '@/utils/money'

const props = defineProps<{ club: Club }>()

const { t, locale } = useI18n()
const currency = currencyOfCountry(props.club.countryCode)

const facts = computed(() => [
  t('clubView.reputation', { value: Math.round(props.club.reputation) }),
  t('clubView.budget', { value: formatOriginalMoney(props.club.finances.transferBudget, currency) }),
  t('clubView.monthlyWage', { value: formatMonthlyWage(props.club.finances.weeklyWage, currency) }),
  t('clubView.academy', { level: props.club.youthAcademy.level }),
])
</script>
