<template>
  <div class="flex flex-col gap-3">
    <div class="fields">
      <label class="field">
        {{ t('patchEditor.cups.source') }}
        <select :value="entry.from" @change="setSource">
          <option v-for="(label, from) in SOURCES" :key="from" :value="from">
            {{ t(`patchEditor.cups.${label}`) }}
          </option>
        </select>
      </label>

      <label v-if="own.from === 'league'" class="field">
        {{ t('patchEditor.cups.league') }}
        <select v-model="own.leagueId">
          <option v-for="league in leagues" :key="league.id" :value="league.id">
            {{ league.name }}
          </option>
        </select>
      </label>
      <label v-else-if="'cupId' in own" class="field">
        {{ t('patchEditor.cups.cup') }}
        <select v-model="own.cupId">
          <option v-for="cup in cups" :key="cup.id" :value="cup.id">{{ cup.name }}</option>
        </select>
      </label>

      <EditorNumber
        v-if="'clubs' in own"
        v-model="own.clubs"
        :label="t('patchEditor.cups.count')"
        :min="1"
        required
      />

      <template v-if="own.from === 'cup'">
        <label class="field">
          {{ t('patchEditor.cups.titlePlace') }}
          <select :value="own.place ?? 'champion'" @change="setTitlePlace(own, textOf($event))">
            <option value="champion">{{ t('patchEditor.cups.champion') }}</option>
            <option value="runnerUp">{{ t('patchEditor.cups.runnerUp') }}</option>
          </select>
        </label>
        <label class="field">
          {{ t('patchEditor.cups.heirLeague') }}
          <select
            :value="own.leagueId ?? ''"
            @change="assignOptional(own, 'leagueId', textOf($event) || undefined)"
          >
            <option value="">{{ t('patchEditor.cups.noLeague') }}</option>
            <option v-for="league in leagues" :key="league.id" :value="league.id">
              {{ league.name }}
            </option>
          </select>
        </label>
      </template>

      <template v-else-if="own.from === 'champions'">
        <EditorNumber
          v-model="own.editions"
          :label="t('patchEditor.cups.editions')"
          :min="1"
          required
        />
        <EditorNumber
          :model-value="own.perCountry"
          :label="t('patchEditor.cups.perCountry')"
          :min="1"
          :placeholder="t('patchEditor.fields.noLimit')"
          @update:model-value="assignOptional(own, 'perCountry', $event)"
        />
      </template>

      <EditorNumber
        v-else-if="own.from === 'cupPhase'"
        v-model="own.phase"
        :label="t('patchEditor.cups.leavingPhase')"
        :min="1"
        required
      />

      <template v-if="own.from === 'league' || own.from === 'cupPhase'">
        <label class="field">
          {{ t('patchEditor.cups.places') }}
          <select
            :value="own.places ? 'some' : 'all'"
            @change="setPlaces(own, textOf($event) === 'some')"
          >
            <option value="all">
              {{ t(`patchEditor.cups.${own.from === 'league' ? 'everyone' : 'everyEliminated'}`) }}
            </option>
            <option value="some">{{ t('patchEditor.cups.byPlace') }}</option>
          </select>
        </label>
        <template v-if="own.places">
          <EditorNumber
            v-model="own.places[0]"
            :label="t('patchEditor.cups.fromPlace')"
            :min="1"
            required
          />
          <EditorNumber
            v-model="own.places[1]"
            :label="t('patchEditor.cups.toPlace')"
            :min="1"
            required
          />
        </template>
      </template>
    </div>

    <ClubPicker
      v-if="clubsLabel"
      :label="t(`patchEditor.cups.${clubsLabel}`)"
      :model-value="('clubIds' in own && own.clubIds) || []"
      @update:model-value="setClubs"
    />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { CupEntry } from '@eleven/shared-types'
import { usePatchEditorContext } from '@/composables/usePatchEditor'
import { assignOptional } from '@/utils/optional'
import ClubPicker from './ClubPicker.vue'
import EditorNumber from './EditorNumber.vue'

type EntryFrom<From extends CupEntry['from']> = Extract<CupEntry, { from: From }>

const SOURCES: Record<CupEntry['from'], string> = {
  league: 'fromLeague',
  ranking: 'fromRanking',
  winners: 'fromWinners',
  cup: 'fromCup',
  champions: 'fromChampions',
  cupPhase: 'fromCupPhase',
  clubs: 'fromClubs',
}

const props = defineProps<{ entry: CupEntry }>()
const emit = defineEmits<{ replace: [entry: CupEntry] }>()

const { t } = useI18n()
const { leagues, cups } = usePatchEditorContext()

const own = computed(() => props.entry)
/** What the clubs named by the entry are for, when it can name any. */
const clubsLabel = computed(() => {
  const { entry } = props
  if (entry.from === 'clubs') return 'fromClubs'
  if (entry.from === 'winners') return 'winnerIds'
  if (entry.from === 'cup') return 'championIds'
  if (entry.from === 'champions' || (entry.from === 'league' && entry.places)) {
    return 'firstEditionIds'
  }
  return null
})

const textOf = (event: Event) => (event.target as HTMLInputElement | HTMLSelectElement).value

function newEntry(from: CupEntry['from'], clubs: number): CupEntry {
  const leagueId = leagues.value[0]?.id ?? ''
  const cupId = cups.value[0]?.id ?? ''
  if (from === 'league') return { from, leagueId }
  if (from === 'cup') return { from, cupId, leagueId }
  if (from === 'champions') return { from, cupId, editions: 4, clubs }
  if (from === 'cupPhase') return { from, cupId, phase: 1, clubs }
  return from === 'clubs' ? { from, clubIds: [] } : { from, clubs }
}

function setSource(event: Event) {
  const clubs = 'clubs' in props.entry ? props.entry.clubs : 2
  emit('replace', newEntry(textOf(event) as CupEntry['from'], clubs))
}

function setTitlePlace(entry: EntryFrom<'cup'>, place: string) {
  assignOptional(entry, 'place', place === 'runnerUp' ? place : undefined)
}

function setPlaces(entry: EntryFrom<'league'> | EntryFrom<'cupPhase'>, byPlace: boolean) {
  if (entry.from === 'cupPhase') assignOptional(entry, 'places', byPlace ? [3, 3] : undefined)
  else {
    assignOptional(entry, 'places', byPlace ? [1, 4] : undefined)
    if (!byPlace) delete entry.clubIds
  }
}

function setClubs(ids: string[]) {
  const entry = own.value
  if (entry.from !== 'ranking' && entry.from !== 'cupPhase') entry.clubIds = ids
}
</script>

<style scoped src="./editor-fields.css"></style>
