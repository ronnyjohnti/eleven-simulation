<template>
  <div v-if="open" :key="open.id" class="flex flex-col gap-5">
    <EditorDetailHeader
      :id="open.id"
      :name="open.name"
      :country="open.countryCode"
      once
      :keep-reason="tenants.length ? t('patchEditor.stadiums.inUse') : undefined"
      @back="openId = null"
      @remove="remove(open.id)"
    />
    <EditorVenueFields :venue="open" />
    <EditorBlock
      :title="t('patchEditor.stadiums.whoPlays', { count: tenants.length })"
      :hint="t('patchEditor.stadiums.whoPlaysHint')"
    >
      <ul v-if="tenants.length" class="flex flex-wrap gap-2">
        <li
          v-for="club in tenants"
          :key="club.id"
          class="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-on-surface bg-surface-container-high"
        >
          <ClubCrest :club="club" :club-id="club.id" :size="18" :preview-url="imageUrl('club', club.id)" />
          {{ club.name }}
          <span class="text-on-surface-variant">
            {{ t(`patchEditor.stadiums.${isVenueOf(open, club.id) ? 'playsAtHome' : 'paysRent'}`) }}
          </span>
        </li>
      </ul>
      <div class="max-w-xs">
        <ClubSelector
          :label="t('patchEditor.stadiums.addClub')"
          :placeholder="t('patchEditor.stadiums.addClub')"
          :except="tenants.map(({ id }) => id)"
          without-guests
          @update:model-value="addTenant"
        />
      </div>
    </EditorBlock>
  </div>

  <div v-else class="flex flex-col gap-4">
    <EditorFilterBar
      v-model="filters"
      :search-label="t('patchEditor.stadiums.search')"
      :create-label="t('patchEditor.stadiums.create')"
      :selects="selects"
      :showing="t('patchEditor.stadiums.showing', { count: shown.length, total: venues.length })"
      @create="create"
      @clear="filters = noVenueFilters()"
    />
    <ul class="flex flex-col gap-2">
      <li v-for="venue in list.items.value" :key="venue.id" :data-venue="venue.id">
        <EditorRow :name="venue.name" @open="openId = venue.id">
          <template #icon><CountryFlag :country="venue.countryCode ?? ''" size="normal" /></template>
          {{ venue.capacity.toLocaleString(locale) }} • {{ ownerName(venue) }}
          <template #actions>
            <span class="flex gap-1.5">
              <ClubCrest
                v-for="club in tenantsOf.get(venue.id)"
                :key="club.id"
                :club="club"
                :club-id="club.id"
                :size="22"
                :title="club.name"
                :preview-url="imageUrl('club', club.id)"
              />
            </span>
          </template>
        </EditorRow>
      </li>
    </ul>
    <ShowMore :list="list" />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Venue } from '@eleven/shared-types'
import { isVenueOf } from '@eleven/simulation-engine'
import ClubCrest from '@/components/app/ClubCrest.vue'
import CountryFlag from '@/components/app/CountryFlag.vue'
import { useCountryOptions } from '@/composables/useCountryName'
import { usePartialList } from '@/composables/usePartialList'
import { usePatchEditorContext, type EditorClub } from '@/composables/usePatchEditor'
import { filterVenues, noVenueFilters } from '@/utils/patchFilters'
import { venueOwnerName } from '@/utils/venues'
import ClubSelector from './ClubSelector.vue'
import EditorBlock from './EditorBlock.vue'
import EditorDetailHeader from './EditorDetailHeader.vue'
import EditorFilterBar from './EditorFilterBar.vue'
import EditorRow from './EditorRow.vue'
import EditorVenueFields from './EditorVenueFields.vue'
import ShowMore from './ShowMore.vue'

const { t, locale } = useI18n()
const { payload, venues, clubs, clubsById, companies, imageUrl, touch } = usePatchEditorContext()

const filters = ref(noVenueFilters())
const openId = ref<string | null>(null)
const open = computed(() => venues.value.find(({ id }) => id === openId.value))

const tenantsOf = computed(() => {
  const found = new Map<string, EditorClub[]>()
  for (const club of clubs.value) {
    const id = club.stadiumId ?? ''
    found.set(id, [...(found.get(id) ?? []), club])
  }
  return found
})
const tenants = computed(() => tenantsOf.value.get(openId.value ?? '') ?? [])

const shown = computed(() => filterVenues(venues.value, filters.value))
const list = usePartialList(shown)

const countries = useCountryOptions(() => venues.value.map(({ countryCode }) => countryCode))
const selects = computed(() => [
  { key: 'country', label: t('patchEditor.catalog.country'), options: countries.value },
  {
    key: 'owner',
    label: t('finances.stadiums.owner'),
    options: (['club', 'public', 'company'] as const).map((value) => ({
      value,
      label: t(`stadiumOwners.${value}`),
    })),
  },
])

function ownerName({ owner }: Venue): string {
  const company =
    owner.type === 'company' && companies.value.find(({ id }) => id === owner.companyId)
  return company ? company.name : venueOwnerName(t, owner, (id) => clubsById.value.get(id)?.name)
}

function create() {
  const id = `stadium-${Date.now()}`
  payload.database!.stadiums = [
    ...venues.value,
    {
      id,
      name: t('patchEditor.fields.newStadium'),
      capacity: 25_000,
      countryCode: 'BRA',
      owner: { type: 'public' },
    },
  ]
  openId.value = id
}

function remove(id: string) {
  payload.database!.stadiums = venues.value.filter((venue) => venue.id !== id)
  openId.value = null
}

function addTenant(clubId: string) {
  const club = clubs.value.find(({ id }) => id === clubId)
  if (club && openId.value) club.stadiumId = openId.value
  touch()
}
</script>
