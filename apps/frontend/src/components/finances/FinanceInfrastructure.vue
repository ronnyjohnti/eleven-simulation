<template>
  <div class="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
    <SectionPanel :title="club.stadium.name" icon="stadium">
      <FactList :facts="stadiumFacts" />
      <p v-if="club.stadium.isRented" class="text-xs text-on-surface-variant">
        {{ t('finances.stadiums.rentedHint') }}
      </p>
      <template v-else>
      <h3 class="pt-2 text-sm font-semibold text-on-surface">
        {{ t('finances.infrastructure.expansion', { seats: number(quote.seatsToAdd) }) }}
      </h3>
      <FactList :facts="expansionFacts" />
      <BaseButton :disabled="busy || balance < quote.cost" @click="$emit('expand', SEATS)">
        {{ t('finances.infrastructure.expand', { cost: formatMoney(quote.cost) }) }}
      </BaseButton>
      <p v-if="balance < quote.cost" class="text-xs text-on-surface-variant text-center">
        {{ t('finances.infrastructure.missing', { value: formatMoney(quote.cost - balance) }) }}
      </p>
      </template>
    </SectionPanel>

    <div class="flex flex-col gap-5">
      <StadiumsPanel
        v-if="venues.length"
        :club="club"
        :clubs="clubs"
        :venues="venues"
        :busy="busy"
        @move="$emit('move', $event)"
        @rent-to="(venueId, clubId) => $emit('rentTo', venueId, clubId)"
        @end-rent="$emit('endRent', $event)"
        @set-rent="(venueId, rent) => $emit('setRent', venueId, rent)"
      />
      <AcademyPanel
        :club="club"
        :busy="busy"
        :link="{ route: 'youth', label: t('finances.infrastructure.seeYouth') }"
        @upgrade="$emit('upgradeAcademy')"
      />
      <TrainingCenterPanel
        :club="club"
        :busy="busy"
        :link="{ route: 'training', label: t('finances.infrastructure.seeTraining') }"
        @upgrade="$emit('upgradeTrainingCenter')"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Club, Venue } from '@eleven/shared-types'
import {
  facilityUpkeep,
  getStadiumUpgradeQuote,
  matchdayCosts,
  pitchLevel,
  type PitchLevel,
} from '@eleven/simulation-engine'
import BaseButton from '@/components/base/BaseButton.vue'
import SectionPanel from '@/components/app/SectionPanel.vue'
import AcademyPanel from './AcademyPanel.vue'
import FactList from './FactList.vue'
import StadiumsPanel from './StadiumsPanel.vue'
import TrainingCenterPanel from './TrainingCenterPanel.vue'
import { ticketsPerHomeMatch } from '@/utils/finances'
import { formatMoney } from '@/utils/money'

const SEATS = 5000

const props = defineProps<{ club: Club; clubs: Club[]; venues: Venue[]; busy: boolean }>()

defineEmits<{
  expand: [seats: number]
  upgradeAcademy: []
  upgradeTrainingCenter: []
  move: [venueId: string]
  rentTo: [venueId: string, clubId: string]
  endRent: [clubId: string]
  setRent: [venueId: string, rent: number]
}>()

const { t, locale } = useI18n()

const number = (value: number) => value.toLocaleString(locale.value)
const balance = computed(() => props.club.finances.balance)
const quote = computed(() => getStadiumUpgradeQuote(props.club, SEATS))

const ticketsNow = computed(() => ticketsPerHomeMatch(props.club))
const ticketsGain = computed(
  () =>
    ticketsPerHomeMatch({
      ...props.club,
      stadium: { ...props.club.stadium, capacity: quote.value.newCapacity },
    }) - ticketsNow.value,
)

const PITCH_LABELS: Record<PitchLevel, string> = {
  poor: 'patchEditor.fields.pitchPoor',
  regular: 'patchEditor.fields.pitchRegular',
  good: 'patchEditor.fields.pitchGood',
  excellent: 'patchEditor.fields.pitchExcellent',
}

const stadiumFacts = computed(() => [
  {
    label: t('finances.infrastructure.capacityLabel'),
    value: t('finances.infrastructure.seats', { seats: number(props.club.stadium.capacity) }),
  },
  {
    label: t('finances.infrastructure.pitch'),
    value: t(PITCH_LABELS[pitchLevel(props.club.stadium.pitchQuality)]),
  },
  {
    label: t('finances.infrastructure.ticketsPerMatch'),
    value: formatMoney(ticketsNow.value),
  },
  {
    label: t('finances.infrastructure.matchdayCosts'),
    value: formatMoney(matchdayCosts(props.club)),
  },
  ...(props.club.stadium.isRented
    ? [
        {
          label: t('finances.stadiums.rentPerYear'),
          value: formatMoney(props.club.venueBooks?.rentPaid ?? 0),
        },
      ]
    : [
        {
          label: t('finances.infrastructure.upkeep'),
          value: formatMoney(facilityUpkeep(props.club).stadium),
        },
      ]),
])
const expansionFacts = computed(() => [
  {
    label: t('finances.infrastructure.newCapacity'),
    value: t('finances.infrastructure.seats', { seats: number(quote.value.newCapacity) }),
  },
  {
    label: t('finances.infrastructure.extraTickets'),
    value: `+${formatMoney(ticketsGain.value)}`,
  },
  {
    label: t('finances.infrastructure.payback'),
    // Beyond the fans that the club has, more seats bring nothing
    value:
      ticketsGain.value > 0
        ? t('finances.infrastructure.paybackMatches', {
            count: Math.ceil(quote.value.cost / ticketsGain.value),
          })
        : t('finances.infrastructure.neverPays'),
  },
])
</script>
