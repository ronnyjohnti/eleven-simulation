<template>
  <SectionPanel :title="t('finances.stadiums.title')" icon="stadium">
    <p v-if="own.length === 0" class="text-xs text-on-surface-variant">
      {{ t('finances.stadiums.none') }}
    </p>
    <article
      v-for="item in own"
      :key="item.venue.id"
      class="flex flex-col gap-3 p-3 rounded-lg bg-surface-container"
    >
      <div class="flex flex-wrap items-center gap-2">
        <div class="flex-1 min-w-40">
          <strong class="block text-sm text-on-surface">{{ item.venue.name }}</strong>
          <span class="text-xs text-on-surface-variant">
            {{ seats(item.venue) }} •
            {{ t('finances.stadiums.upkeepPerYear', { value: formatMoney(item.upkeep) }) }}
          </span>
        </div>
        <span
          v-if="item.venue.id === club.stadiumId"
          class="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-primary/15 text-primary"
        >
          {{ t('finances.stadiums.main') }}
        </span>
        <RowButton v-else icon="home" :disabled="busy" @click="$emit('move', item.venue.id)">
          {{ t('finances.stadiums.use') }}
        </RowButton>
      </div>
      <div
        v-for="tenant in item.tenants"
        :key="tenant.club.id"
        class="flex items-center gap-2 text-xs text-on-surface"
      >
        <ClubCrest :club="tenant.club" :club-id="tenant.club.id" :size="20" />
        <span class="flex-1">
          {{
            t('finances.stadiums.tenant', {
              club: tenant.club.name,
              value: formatMoney(tenantRent(tenant.club, item.venue)),
            })
          }}
        </span>
        <RowButton
          v-if="tenant.hasHome"
          icon="logout"
          tone="danger"
          :disabled="busy"
          @click="$emit('endRent', tenant.club.id)"
        >
          {{ t('finances.stadiums.endRent') }}
        </RowButton>
      </div>
      <div class="flex flex-wrap items-end gap-3">
        <label class="flex flex-col gap-1 text-xs text-on-surface-variant">
          {{ t('finances.stadiums.rentPerYear') }}
          <MoneyInput
            :model-value="venueRent(item.venue)"
            lazy
            class="w-36 px-2.5 py-1.5 rounded-lg border border-outline-variant/30 bg-surface-container-low text-sm text-on-surface"
            :disabled="busy"
            @update:model-value="$emit('setRent', item.venue.id, $event)"
          />
        </label>
        <RowButton
          v-for="offer in item.interested"
          :key="offer.club.id"
          icon="handshake"
          :disabled="busy"
          @click="$emit('rentTo', item.venue.id, offer.club.id)"
        >
          {{ t('finances.stadiums.rentTo', { club: offer.club.name }) }}
        </RowButton>
        <span v-if="item.interested.length === 0" class="pb-2 text-xs text-on-surface-variant">
          {{ t('finances.stadiums.nobody') }}
        </span>
      </div>
      <p v-if="item.tenants.length > 0" class="text-xs text-on-surface-variant">
        {{ t('finances.stadiums.rentHint') }}
      </p>
    </article>

    <div v-if="forRent.length" class="flex flex-col gap-2 pt-2">
      <h3 class="text-sm font-semibold text-on-surface">{{ t('finances.stadiums.rentAnother') }}</h3>
      <SearchSelector
        :label="t('finances.stadiums.rentAnother')"
        :placeholder="t('finances.stadiums.choose')"
        :options="forRent"
        :model-value="chosenId"
        @update:model-value="chosenId = $event"
      />
      <template v-if="chosen">
        <FactList :facts="chosenFacts" />
        <BaseButton :disabled="busy" @click="move(chosen.id)">
          {{ t('finances.stadiums.rent') }}
        </BaseButton>
      </template>
    </div>
  </SectionPanel>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Club, Venue } from '@eleven/shared-types'
import {
  interestedTenants,
  isVenueOf,
  mayUseVenue,
  seatUpkeep,
  tenantRent,
  venueGain,
  venueRent,
} from '@eleven/simulation-engine'
import BaseButton from '@/components/base/BaseButton.vue'
import ClubCrest from '@/components/app/ClubCrest.vue'
import MoneyInput from '@/components/app/MoneyInput.vue'
import RowButton from '@/components/app/RowButton.vue'
import SearchSelector from '@/components/app/SearchSelector.vue'
import SectionPanel from '@/components/app/SectionPanel.vue'
import FactList from './FactList.vue'
import { formatMoney, formatSignedMoney } from '@/utils/money'
import { venueOwnerName } from '@/utils/venues'

const MAX_INTERESTED = 3

const props = defineProps<{ club: Club; clubs: Club[]; venues: Venue[]; busy: boolean }>()
const emit = defineEmits<{
  move: [venueId: string]
  rentTo: [venueId: string, clubId: string]
  endRent: [clubId: string]
  setRent: [venueId: string, rent: number]
}>()

const { t, locale } = useI18n()

const seats = ({ capacity }: Venue) =>
  t('finances.infrastructure.seats', { seats: capacity.toLocaleString(locale.value) })

const own = computed(() =>
  props.venues
    .filter((venue) => isVenueOf(venue, props.club.id))
    .map((venue) => ({
      venue,
      upkeep: seatUpkeep(venue.capacity),
      tenants: props.clubs
        .filter(({ id, stadiumId }) => stadiumId === venue.id && id !== props.club.id)
        .map((club) => ({
          club,
          hasHome: props.venues.some((other) => isVenueOf(other, club.id)),
        })),
      interested: interestedTenants(venue, props.clubs).slice(0, MAX_INTERESTED),
    })),
)

/** The ones of the country where the club could play. */
const forRent = computed(() =>
  props.venues.filter(
    (venue) =>
      venue.id !== props.club.stadiumId &&
      venue.countryCode === props.club.countryCode &&
      !isVenueOf(venue, props.club.id) &&
      mayUseVenue(venue, props.club.id),
  ),
)
const chosenId = ref('')
const chosen = computed(() => forRent.value.find(({ id }) => id === chosenId.value))
const chosenFacts = computed(() => {
  const venue = chosen.value
  if (!venue) return []
  const clubName = (id: string) => props.clubs.find((club) => club.id === id)?.name
  return [
    { label: t('finances.infrastructure.capacityLabel'), value: seats(venue) },
    { label: t('finances.stadiums.owner'), value: venueOwnerName(t, venue.owner, clubName) },
    { label: t('finances.stadiums.rentPerYear'), value: formatMoney(venueRent(venue)) },
    { label: t('finances.stadiums.gain'), value: formatSignedMoney(venueGain(props.club, venue)) },
  ]
})

function move(venueId: string) {
  chosenId.value = ''
  emit('move', venueId)
}
</script>
