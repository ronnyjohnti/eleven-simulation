<template>
  <div class="flex flex-col gap-6">
    <EditorBlock :title="t('patchEditor.stadiums.main')" :hint="mainHint">
      <div class="fields">
        <div class="field">
          {{ t('patchEditor.clubs.stadium') }}
          <VenueSelector
            v-model="own.stadiumId"
            :label="t('patchEditor.stadiums.main')"
            :country-code="club.countryCode"
          />
        </div>
        <EditorMoney
          v-model="ticketPrice"
          :label="t('patchEditor.stadiums.ticketPrice')"
          :currency="currencyOfCountry(club.countryCode)"
        />
      </div>
    </EditorBlock>

    <EditorBlock
      :title="t('patchEditor.stadiums.owned', { count: owned.length })"
      :hint="t('patchEditor.stadiums.ownedHint')"
    >
      <details
        v-for="venue in owned"
        :key="venue.id"
        class="rounded-xl bg-surface-container-low border border-outline-variant/15"
      >
        <summary class="flex flex-wrap items-center gap-2 px-4 py-3 cursor-pointer text-sm">
          <strong class="text-on-surface">{{ venue.name }}</strong>
          <span class="text-xs text-on-surface-variant">
            {{ t('finances.infrastructure.seats', { seats: venue.capacity.toLocaleString(locale) }) }}
            •
            {{
              t('finances.stadiums.upkeepPerYear', {
                value: formatMoney(seatUpkeep(venue.capacity), currencyOfCountry(club.countryCode)),
              })
            }}
          </span>
          <span
            v-if="venue.id === club.stadiumId"
            class="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-primary/15 text-primary"
          >
            {{ t('finances.stadiums.main') }}
          </span>
          <span v-for="tenant in tenantsOf(venue)" :key="tenant.id" class="text-xs text-on-surface-variant">
            {{ t('patchEditor.stadiums.rentedTo', { club: tenant.name }) }}
          </span>
        </summary>
        <div class="px-4 pb-4 pt-1"><EditorVenueFields :venue="venue" /></div>
      </details>
      <div class="flex flex-wrap items-center gap-3">
        <RowButton icon="add" @click="create">{{ t('patchEditor.stadiums.create') }}</RowButton>
        <div class="w-72 max-w-full">
          <VenueSelector
            :label="t('patchEditor.stadiums.acquire')"
            :placeholder="t('patchEditor.stadiums.acquire')"
            :country-code="club.countryCode"
            :except="owned.map(({ id }) => id)"
            @update:model-value="acquire"
          />
        </div>
      </div>
    </EditorBlock>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Venue } from '@eleven/shared-types'
import { currencyOfCountry, isVenueOf, seatUpkeep, venueRent } from '@eleven/simulation-engine'
import RowButton from '@/components/app/RowButton.vue'
import { usePatchEditorContext, type EditorClub } from '@/composables/usePatchEditor'
import { formatMoney } from '@/utils/money'
import EditorBlock from './EditorBlock.vue'
import EditorMoney from './EditorMoney.vue'
import EditorVenueFields from './EditorVenueFields.vue'
import VenueSelector from './VenueSelector.vue'

const DEFAULT_TICKET = 20

const props = defineProps<{ club: EditorClub }>()

const { t, locale } = useI18n()
const { payload, venues, clubs } = usePatchEditorContext()

const own = computed(() => props.club)
const owned = computed(() => venues.value.filter((venue) => isVenueOf(venue, props.club.id)))
const main = computed(() => venues.value.find(({ id }) => id === props.club.stadiumId))
const ticketPrice = computed({
  get: () => props.club.stadium.ticketPrice ?? DEFAULT_TICKET,
  set: (price) => (own.value.stadium.ticketPrice = price),
})

const mainHint = computed(() => {
  if (!main.value) return undefined
  if (isVenueOf(main.value, props.club.id)) return t('patchEditor.stadiums.noRent')
  const currency = currencyOfCountry(props.club.countryCode)
  return t('patchEditor.stadiums.rents', { value: formatMoney(venueRent(main.value), currency) })
})

const tenantsOf = (venue: Venue) =>
  clubs.value.filter(({ id, stadiumId }) => stadiumId === venue.id && id !== props.club.id)

function create() {
  const { id, countryCode, state } = props.club
  payload.database!.stadiums = [
    ...venues.value,
    {
      id: `stadium-${Date.now()}`,
      name: t('patchEditor.fields.newStadium'),
      capacity: 10_000,
      owner: { type: 'club', clubId: id },
      ...(countryCode ? { countryCode } : {}),
      ...(state ? { state } : {}),
    },
  ]
}

function acquire(venueId: string) {
  const venue = venues.value.find(({ id }) => id === venueId)
  if (venue) venue.owner = { type: 'club', clubId: props.club.id }
}
</script>

<style scoped src="./editor-fields.css"></style>
