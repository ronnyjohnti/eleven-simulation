<template>
  <EditorPlayerDetail
    v-if="open"
    :key="open.id"
    :player="open"
    @back="openId = null"
    @renamed="openId = $event"
    @remove="remove(open.id)"
  />
  <div v-else class="flex flex-col gap-4">
    <EditorFilterBar
      v-model="filters"
      :search-label="t('patchEditor.players.search')"
      :create-label="t('patchEditor.players.add')"
      :selects="selects"
      :showing="t('patchEditor.players.showing', { count: shown.length, total: squad.length })"
      @create="create"
      @clear="filters = noPlayerFilters()"
    >
      <template #fields>
        <div v-if="!club" class="field">
          {{ t('stadiumOwners.club') }}
          <ClubSelector
            v-model="filters.clubId"
            :label="t('stadiumOwners.club')"
            :placeholder="t('patchEditor.catalog.all')"
            :empty-label="t('patchEditor.catalog.all')"
          />
        </div>
        <div class="field">
          {{ t('patchEditor.players.nationality') }}
          <CountrySelector
            :model-value="filters.nationality"
            :label="t('patchEditor.players.nationality')"
            :empty-label="t('patchEditor.catalog.all')"
            @update:model-value="filters.nationality = $event ?? ''"
          />
        </div>
        <fieldset v-for="range in RANGES" :key="range.label" class="field">
          <legend class="mb-[5px]">{{ t(`patchEditor.players.${range.label}`) }}</legend>
          <div class="flex items-center gap-1.5">
            <input
              v-for="key in range.keys"
              :key="key"
              :value="filters[key] ?? ''"
              type="number"
              min="0"
              max="100"
              :placeholder="t(`patchEditor.players.${key.startsWith('min') ? 'from' : 'to'}`)"
              :aria-label="t(`patchEditor.players.${key}`)"
              @input="setLimit(key, $event)"
            />
          </div>
        </fieldset>
        <label class="field">
          {{ t('patchEditor.players.order') }}
          <select v-model="order">
            <option v-for="item in PLAYER_ORDERS" :key="item" :value="item">
              {{ t(`patchEditor.players.orders.${item}`) }}
            </option>
          </select>
        </label>
      </template>
    </EditorFilterBar>
    <ul class="flex flex-col gap-2">
      <li v-for="player in list.items.value" :key="player.id" :data-player="player.id">
        <PlayerEditorRow :player="player" @open="openId = player.id" />
      </li>
    </ul>
    <ShowMore :list="list" />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import CountrySelector from '@/components/app/CountrySelector.vue'
import { usePartialList } from '@/composables/usePartialList'
import { usePatchEditorContext, type EditorClub } from '@/composables/usePatchEditor'
import { newPlayer } from '@/utils/newRecords'
import {
  filterPlayers,
  NO_LEAGUE,
  noPlayerFilters,
  PLAYER_ORDERS,
  PLAYER_SITUATIONS,
  type PlayerOrder,
} from '@/utils/patchFilters'
import { POSITIONS } from '@/utils/playerPositions'
import ClubSelector from './ClubSelector.vue'
import EditorFilterBar from './EditorFilterBar.vue'
import EditorPlayerDetail from './EditorPlayerDetail.vue'
import PlayerEditorRow from './PlayerEditorRow.vue'
import ShowMore from './ShowMore.vue'

const RANGES = [
  { label: 'age', keys: ['minAge', 'maxAge'] },
  { label: 'overall', keys: ['minOverall', 'maxOverall'] },
] as const

/** With a club, only its squad. */
const props = defineProps<{ club?: EditorClub }>()

const { t } = useI18n()
const { payload, players, clubs, leagues, startDate } = usePatchEditorContext()

const filters = ref(noPlayerFilters())
const order = ref<PlayerOrder>('overall')
const openId = ref<string | null>(null)
const open = computed(() => players.value.find(({ id }) => id === openId.value))

const squad = computed(() =>
  props.club ? players.value.filter(({ clubId }) => clubId === props.club!.id) : players.value,
)
const shown = computed(() =>
  filterPlayers(squad.value, filters.value, order.value, {
    clubsById: new Map(clubs.value.map((club) => [club.id, club])),
    leagueIds: new Set(leagues.value.map(({ id }) => id)),
    date: startDate.value,
  }),
)
const list = usePartialList(shown, () => [filters.value, order.value])

const selects = computed(() => [
  ...(props.club
    ? []
    : [
        {
          key: 'leagueId',
          label: t('patchEditor.fields.league'),
          options: [
            ...leagues.value.map(({ id, name }) => ({ value: id, label: name })),
            { value: NO_LEAGUE, label: t('patchEditor.fields.noLeague') },
          ],
        },
      ]),
  {
    key: 'position',
    label: t('patchEditor.players.positions'),
    options: POSITIONS.map((value) => ({ value, label: value })),
  },
  {
    key: 'situation',
    label: t('patchEditor.players.situation'),
    options: PLAYER_SITUATIONS.filter((value) => !props.club || value !== 'free').map((value) => ({
      value,
      label: t(`patchEditor.players.situations.${value}`),
    })),
  },
])

function setLimit(key: (typeof RANGES)[number]['keys'][number], event: Event) {
  const { value } = event.target as HTMLInputElement
  filters.value = { ...filters.value, [key]: value === '' ? undefined : Number(value) }
}

function create() {
  const player = newPlayer(t, props.club ?? clubs.value[0], startDate.value)
  payload.players = [player, ...players.value]
  openId.value = player.id
}

function remove(id: string) {
  payload.players = players.value.filter((player) => player.id !== id)
  openId.value = null
}
</script>

<style scoped src="./editor-fields.css"></style>
