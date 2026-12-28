<template>
  <AppModal wide :title="t('patchEditor.region.open')" :subtitle="title" @close="$emit('close')">
    <div class="fields">
      <EditorCountry v-model="country" :empty-label="t('patchEditor.catalog.all')" />
      <label v-if="!country" class="field">
        {{ t('patchEditor.catalog.continent') }}
        <select v-model="continent">
          <option value="">{{ t('patchEditor.catalog.all') }}</option>
          <option v-for="item in CONTINENTS" :key="item" :value="item">
            {{ t(`patchEditor.catalog.continents.${item}`) }}
          </option>
        </select>
      </label>
      <label class="field">
        {{ t('patchEditor.fields.league') }}
        <select v-model="leagueId">
          <option value="">{{ t('patchEditor.catalog.all') }}</option>
          <option v-for="league in leagues" :key="league.id" :value="league.id">
            {{ league.name }}
          </option>
        </select>
      </label>
    </div>
    <StatesPicker v-if="isBrazil" v-model="states" />

    <div class="flex items-center justify-between gap-3 text-xs text-on-surface-variant">
      <span role="status">{{ t('patchEditor.region.found', { count: found.length }) }}</span>
      <button
        type="button"
        class="font-semibold text-primary hover:underline cursor-pointer"
        @click="toggleAll"
      >
        {{ t(`patchEditor.region.${isAllChosen ? 'chooseNone' : 'chooseAll'}`) }}
      </button>
    </div>
    <ul class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1 max-h-72 overflow-y-auto">
      <li v-for="club in found" :key="club.id">
        <label
          class="flex items-center gap-2 px-2 py-1.5 rounded-lg text-sm text-on-surface cursor-pointer hover:bg-surface-container-high"
        >
          <input v-model="chosen" type="checkbox" :value="club.id" />
          <ClubCrest
            :club-id="club.id"
            :initials="club.shortName"
            :size="20"
            :preview-url="imageUrl('club', club.id)"
          />
          <span class="truncate">{{ club.name }}</span>
          <span v-if="club.state" class="ml-auto text-xs text-on-surface-variant">{{ club.state }}</span>
        </label>
      </li>
    </ul>
    <template #footer>
      <BaseButton variant="ghost" @click="$emit('close')">{{ t('common.cancel') }}</BaseButton>
      <BaseButton :disabled="toAdd.length === 0" @click="$emit('add', toAdd)">
        {{ t('patchEditor.region.add', { count: toAdd.length }) }}
      </BaseButton>
    </template>
  </AppModal>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import AppModal from '@/components/app/AppModal.vue'
import ClubCrest from '@/components/app/ClubCrest.vue'
import BaseButton from '@/components/base/BaseButton.vue'
import { usePatchEditorContext } from '@/composables/usePatchEditor'
import { continentOf, CONTINENTS, countryIso2, type Continent } from '@/utils/countries'
import EditorCountry from './EditorCountry.vue'
import StatesPicker from './StatesPicker.vue'

const props = defineProps<{ title: string; except: string[]; withoutGuests?: boolean }>()
defineEmits<{ close: []; add: [ids: string[]] }>()

const { t } = useI18n()
const { clubOptions, leagues, imageUrl } = usePatchEditorContext()

const country = ref<string | undefined>('BRA')
const continent = ref<Continent | ''>('')
const leagueId = ref('')
const states = ref<string[]>([])
const chosen = ref<string[]>([])

const isBrazil = computed(() => countryIso2(country.value) === 'br')
const found = computed(() => {
  const except = new Set(props.except)
  return clubOptions.value.filter(
    (club) =>
      !except.has(club.id) &&
      !(club.isGuest && props.withoutGuests) &&
      (!country.value || club.countryCode === country.value) &&
      (country.value || !continent.value || continentOf(club.countryCode) === continent.value) &&
      (!leagueId.value || club.leagueId === leagueId.value) &&
      (!isBrazil.value || states.value.length === 0 || states.value.includes(club.state ?? '')),
  )
})
/** Only what is on the screen is added, even if more was marked under other filters. */
const toAdd = computed(() =>
  found.value.filter(({ id }) => chosen.value.includes(id)).map(({ id }) => id),
)
const isAllChosen = computed(
  () => found.value.length > 0 && toAdd.value.length === found.value.length,
)

function toggleAll() {
  chosen.value = isAllChosen.value ? [] : found.value.map(({ id }) => id)
}
</script>

<style scoped src="./editor-fields.css"></style>
