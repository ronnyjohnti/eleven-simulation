<template>
  <div class="flex flex-col gap-5">
    <div class="fields">
      <label class="field">
        {{ t('patchEditor.catalog.name') }}
        <input v-model="own.name" type="text" />
      </label>
      <EditorNumber
        v-model="own.capacity"
        :label="t('patchEditor.clubs.capacity')"
        :min="100"
        :max="200000"
        :step="500"
        required
      />
      <EditorCountry v-model="own.countryCode" />
      <div v-if="countryIso2(venue.countryCode) === 'br'" class="field">
        {{ t('patchEditor.clubs.state') }}
        <StateSelector v-model="own.state" />
      </div>
      <label class="field">
        {{ t('patchEditor.stadiums.city') }}
        <input
          :value="venue.city"
          type="text"
          @change="assignOptional(own, 'city', textOf($event) || undefined)"
        />
      </label>
      <label class="field">
        {{ t('patchEditor.clubs.pitchQuality') }}
        <select v-model="own.pitchQuality">
          <option :value="undefined">—</option>
          <option value="poor">{{ t('patchEditor.fields.pitchPoor') }}</option>
          <option value="regular">{{ t('patchEditor.fields.pitchRegular') }}</option>
          <option value="good">{{ t('patchEditor.fields.pitchGood') }}</option>
          <option value="excellent">{{ t('patchEditor.fields.pitchExcellent') }}</option>
        </select>
        <span class="hint">{{ t('patchEditor.clubs.pitchHint') }}</span>
      </label>
    </div>

    <EditorBlock :title="t('finances.stadiums.owner')" :hint="t('patchEditor.stadiums.ownerHint')">
      <div class="fields">
        <label class="field">
          {{ t('patchEditor.stadiums.ownerType') }}
          <select :value="venue.owner.type" @change="setOwnerType">
            <option v-for="type in OWNERS" :key="type" :value="type">
              {{ t(`stadiumOwners.${type}`) }}
            </option>
          </select>
        </label>
        <div v-if="own.owner.type === 'club'" class="field">
          {{ t('stadiumOwners.club') }}
          <ClubSelector v-model="own.owner.clubId" :label="t('finances.stadiums.owner')" without-guests />
        </div>
        <div v-else-if="own.owner.type === 'company'" class="field">
          {{ t('stadiumOwners.company') }}
          <CompanySelector
            :label="t('finances.stadiums.owner')"
            :types="['investor', 'brand']"
            :model-value="own.owner.companyId"
            @update:model-value="own.owner = { type: 'company', companyId: $event }"
          />
        </div>
        <label v-else class="field">
          {{ t('patchEditor.stadiums.publicName') }}
          <input
            v-model="own.owner.name"
            type="text"
            :placeholder="t('patchEditor.stadiums.publicExample')"
          />
        </label>
        <EditorMoney
          :model-value="venueRent(venue)"
          :label="t('finances.stadiums.rentPerYear')"
          :currency="currencyOfCountry(venue.countryCode)"
          :hint="venue.yearlyRent === undefined ? t('patchEditor.stadiums.rentAutomatic') : undefined"
          @update:model-value="own.yearlyRent = $event"
        />
        <label v-if="venue.owner.type === 'club'" class="flex items-center gap-2 pt-6 text-sm text-on-surface">
          <input
            type="checkbox"
            :checked="venue.isForRent ?? false"
            @change="own.isForRent = ($event.target as HTMLInputElement).checked"
          />
          {{ t('patchEditor.stadiums.isForRent') }}
        </label>
      </div>
    </EditorBlock>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Venue, VenueOwner } from '@eleven/shared-types'
import { currencyOfCountry, venueRent } from '@eleven/simulation-engine'
import { usePatchEditorContext } from '@/composables/usePatchEditor'
import { countryIso2 } from '@/utils/countries'
import { assignOptional } from '@/utils/optional'
import ClubSelector from './ClubSelector.vue'
import CompanySelector from './CompanySelector.vue'
import EditorBlock from './EditorBlock.vue'
import EditorCountry from './EditorCountry.vue'
import EditorMoney from './EditorMoney.vue'
import EditorNumber from './EditorNumber.vue'
import StateSelector from './StateSelector.vue'

const OWNERS: VenueOwner['type'][] = ['club', 'public', 'company']

const props = defineProps<{ venue: Venue }>()

const { t } = useI18n()
const { clubs } = usePatchEditorContext()

// The stadium is part of the open patch, which the editor changes in place
const own = computed(() => props.venue)
const textOf = (event: Event) => (event.target as HTMLInputElement).value.trim()

function setOwnerType(event: Event) {
  const type = (event.target as HTMLSelectElement).value
  if (type === 'club') {
    // The one that plays there is the best guess
    const tenant = clubs.value.find(({ stadiumId }) => stadiumId === props.venue.id)
    own.value.owner = { type, clubId: tenant?.id ?? clubs.value[0]?.id ?? '' }
  } else own.value.owner = type === 'company' ? { type } : { type: 'public' }
}
</script>

<style scoped src="./editor-fields.css"></style>
