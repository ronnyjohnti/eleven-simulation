<template>
  <div class="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
    <SectionPanel :title="club.stadium.name" icon="stadium">
      <FactList :facts="stadiumFacts" />
      <h3 class="pt-2 text-sm font-semibold text-on-surface">
        {{ t('finances.infrastructure.expansion', { seats: number(quote.seatsToAdd) }) }}
      </h3>
      <FactList :facts="expansionFacts" />
      <BaseButton :disabled="busy || balance < quote.cost" @click="$emit('expand', SEATS)">
        {{ t('finances.infrastructure.expand', { cost: formatCurrencyBRL(quote.cost) }) }}
      </BaseButton>
      <p v-if="balance < quote.cost" class="text-xs text-on-surface-variant text-center">
        {{ t('finances.infrastructure.missing', { value: formatCurrencyBRL(quote.cost - balance) }) }}
      </p>
    </SectionPanel>

    <SectionPanel :title="t('finances.infrastructure.academy')" icon="school">
      <div class="flex items-baseline justify-between text-sm text-on-surface">
        <strong>{{ t('finances.infrastructure.level', { level: academyLevel }) }}</strong>
        <RouterLink :to="{ name: 'youth' }" class="text-xs text-secondary hover:underline">
          {{ t('finances.infrastructure.seeYouth') }}
        </RouterLink>
      </div>
      <MeterBar :value="academyLevel" :max="20" />
      <FactList :facts="academyFacts" />
      <template v-if="academyCost !== null">
        <BaseButton :disabled="busy || balance < academyCost" @click="$emit('upgradeAcademy')">
          {{
            t('finances.infrastructure.upgrade', {
              level: academyLevel + 1,
              cost: formatCurrencyBRL(academyCost),
            })
          }}
        </BaseButton>
        <p v-if="balance < academyCost" class="text-xs text-on-surface-variant text-center">
          {{
            t('finances.infrastructure.missing', { value: formatCurrencyBRL(academyCost - balance) })
          }}
        </p>
      </template>
      <p v-else class="text-sm text-on-surface">{{ t('finances.infrastructure.maxLevel') }}</p>
    </SectionPanel>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { Club } from '@eleven/shared-types'
import {
  getStadiumUpgradeQuote,
  getYouthAcademyQuality,
  getYouthAcademyUpgradeCost,
} from '@eleven/simulation-engine'
import BaseButton from '@/components/base/BaseButton.vue'
import MeterBar from '@/components/app/MeterBar.vue'
import SectionPanel from '@/components/app/SectionPanel.vue'
import FactList from './FactList.vue'
import { ticketsPerHomeMatch } from '@/utils/finances'
import { formatCurrencyBRL } from '@/utils/formatters'

const SEATS = 5000

const props = defineProps<{ club: Club; busy: boolean }>()

defineEmits<{ expand: [seats: number]; upgradeAcademy: [] }>()

const { t, locale } = useI18n()

const number = (value: number) => value.toLocaleString(locale.value)
const balance = computed(() => props.club.finances.balance)
const academyLevel = computed(() => props.club.youthAcademy.level)
const academyCost = computed(() => getYouthAcademyUpgradeCost(props.club))
const academyFacts = computed(() => {
  const level = props.club.youthAcademy.level
  const potential = (at: number) => String(getYouthAcademyQuality(at).maxPotential)
  const now = {
    label: t('finances.infrastructure.maxPotential'),
    value: potential(level),
  }
  if (academyCost.value === null) return [now]
  return [
    now,
    {
      label: t('finances.infrastructure.nextLevel'),
      value: t('finances.infrastructure.nextLevelGain'),
    },
  ]
})
const quote = computed(() => getStadiumUpgradeQuote(props.club, SEATS))

const ticketsNow = computed(() => ticketsPerHomeMatch(props.club))
const ticketsGain = computed(
  () =>
    ticketsPerHomeMatch({
      ...props.club,
      stadium: { ...props.club.stadium, capacity: quote.value.newCapacity },
    }) - ticketsNow.value,
)

const stadiumFacts = computed(() => [
  {
    label: t('finances.infrastructure.capacityLabel'),
    value: t('finances.infrastructure.seats', { seats: number(props.club.stadium.capacity) }),
  },
  {
    label: t('finances.infrastructure.ticketsPerMatch'),
    value: formatCurrencyBRL(ticketsNow.value),
  },
])
const expansionFacts = computed(() => [
  {
    label: t('finances.infrastructure.newCapacity'),
    value: t('finances.infrastructure.seats', { seats: number(quote.value.newCapacity) }),
  },
  {
    label: t('finances.infrastructure.extraTickets'),
    value: `+${formatCurrencyBRL(ticketsGain.value)}`,
  },
  {
    label: t('finances.infrastructure.payback'),
    value: t('finances.infrastructure.paybackMatches', {
      count: Math.ceil(quote.value.cost / ticketsGain.value),
    }),
  },
])
</script>
