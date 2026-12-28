<template>
  <EditorClubDetail
    v-if="open"
    :key="open.id"
    :club="open"
    @back="openId = null"
    @renamed="openId = $event"
    @remove="removing = open"
  />
  <div v-else class="flex flex-col gap-4">
    <EditorFilterBar
      v-model="filters"
      :search-label="t('patchEditor.clubs.search')"
      :create-label="t('patchEditor.clubs.add')"
      :selects="selects"
      :showing="t('patchEditor.clubs.showing', { count: shown.length, total: clubs.length })"
      @create="create"
      @clear="filters = noClubFilters()"
    />
    <ul class="flex flex-col gap-2">
      <li v-for="club in list.items.value" :key="club.id" :data-club="club.id">
        <EditorRow :name="club.name" @open="openId = club.id">
          <template #icon>
            <EditorImage type="club" :image-id="club.id" :name="club.name" :size="32" />
          </template>
          <CountryFlag :country="club.countryCode ?? ''" />
          {{ facts(club) }}
          <template #actions>
            <span class="hidden sm:block text-xs text-on-surface-variant">
              {{ t('clubView.squad', { count: squadSizes.get(club.id) ?? 0 }) }}
            </span>
          </template>
        </EditorRow>
      </li>
    </ul>
    <ShowMore :list="list" />
  </div>
  <ConfirmDialog
    v-if="removing"
    :title="t('patchEditor.catalog.remove')"
    :message="t('patchEditor.clubs.removeQuestion', { name: removing.name })"
    :confirm-label="t('patchEditor.catalog.remove')"
    @cancel="removing = null"
    @confirm="remove(removing.id)"
  />
</template>

<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import ConfirmDialog from '@/components/app/ConfirmDialog.vue'
import CountryFlag from '@/components/app/CountryFlag.vue'
import { useCountryOptions } from '@/composables/useCountryName'
import { usePartialList } from '@/composables/usePartialList'
import { usePatchEditorContext, type EditorClub } from '@/composables/usePatchEditor'
import { removeClub } from '@/services/patch-records'
import { BRAZIL_STATES } from '@/utils/brazilStates'
import { countryIso2 } from '@/utils/countries'
import { filterClubs, NO_LEAGUE, noClubFilters } from '@/utils/patchFilters'
import { newClub } from '@/utils/newRecords'
import EditorClubDetail from './EditorClubDetail.vue'
import EditorFilterBar from './EditorFilterBar.vue'
import EditorImage from './EditorImage.vue'
import EditorRow from './EditorRow.vue'
import ShowMore from './ShowMore.vue'

const { t } = useI18n()
const { payload, clubs, leagues, players, venues, touch } = usePatchEditorContext()

const filters = ref(noClubFilters())
const openId = ref<string | null>(null)
const removing = shallowRef<EditorClub | null>(null)
const open = computed(() => clubs.value.find(({ id }) => id === openId.value))

const leagueNames = computed(() => new Map(leagues.value.map(({ id, name }) => [id, name])))
const shown = computed(() =>
  filterClubs(clubs.value, filters.value, new Set(leagueNames.value.keys())),
)
const list = usePartialList(shown, () => filters.value)

const squadSizes = computed(() => {
  const sizes = new Map<string, number>()
  for (const { clubId } of players.value) {
    if (clubId) sizes.set(clubId, (sizes.get(clubId) ?? 0) + 1)
  }
  return sizes
})

const facts = ({ state, competitionId, reputation }: EditorClub) =>
  [
    state,
    leagueNames.value.get(competitionId ?? '') ?? t('patchEditor.fields.noLeague'),
    t('clubView.reputation', { value: reputation }),
  ]
    .filter(Boolean)
    .join(' • ')

const countries = useCountryOptions(() => clubs.value.map(({ countryCode }) => countryCode))
const selects = computed(() => [
  { key: 'country', label: t('patchEditor.catalog.country'), options: countries.value },
  ...(!filters.value.country || countryIso2(filters.value.country) === 'br'
    ? [
        {
          key: 'state',
          label: t('patchEditor.clubs.state'),
          options: Object.entries(BRAZIL_STATES).map(([value, label]) => ({ value, label })),
        },
      ]
    : []),
  {
    key: 'leagueId',
    label: t('patchEditor.fields.league'),
    options: [
      ...leagues.value.map(({ id, name }) => ({ value: id, label: name })),
      { value: NO_LEAGUE, label: t('patchEditor.fields.noLeague') },
    ],
  },
])

function create() {
  const { club, venue } = newClub(t, leagues.value[0])
  payload.clubs = [club, ...clubs.value]
  payload.database!.stadiums = [...venues.value, venue]
  openId.value = club.id
}

function remove(id: string) {
  removeClub(payload, id)
  removing.value = null
  openId.value = null
  touch()
}
</script>
