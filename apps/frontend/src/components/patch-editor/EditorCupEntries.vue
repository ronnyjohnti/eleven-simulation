<template>
  <div class="flex flex-col gap-2">
    <strong class="text-xs text-on-surface">{{ t('patchEditor.cups.entries') }}</strong>
    <div v-for="(entry, i) in entries" :key="i" class="flex flex-wrap items-end gap-3">
      <label class="field w-48">
        {{ t('patchEditor.cups.source') }}
        <select :value="entry.from" @change="setSource(i, textOf($event) as CupEntry['from'])">
          <option value="league">{{ t('patchEditor.cups.fromLeague') }}</option>
          <option value="ranking">{{ t('patchEditor.cups.fromRanking') }}</option>
          <option value="winners">{{ t('patchEditor.cups.fromWinners') }}</option>
          <option value="cup">{{ t('patchEditor.cups.fromCup') }}</option>
          <option value="champions">{{ t('patchEditor.cups.fromChampions') }}</option>
          <option value="cupPhase">{{ t('patchEditor.cups.fromCupPhase') }}</option>
          <option value="clubs">{{ t('patchEditor.cups.fromClubs') }}</option>
        </select>
      </label>
      <template v-if="entry.from === 'league'">
        <label class="field w-56">
          {{ t('patchEditor.cups.league') }}
          <select v-model="entry.leagueId">
            <option v-for="league in leagues" :key="league.id" :value="league.id">
              {{ league.name }}
            </option>
          </select>
        </label>
        <label class="field w-32">
          {{ t('patchEditor.cups.places') }}
          <select
            :value="entry.places ? 'some' : 'all'"
            @change="setPlaces(entry, textOf($event) === 'some')"
          >
            <option value="all">{{ t('patchEditor.cups.everyone') }}</option>
            <option value="some">{{ t('patchEditor.cups.byPlace') }}</option>
          </select>
        </label>
        <template v-if="entry.places">
          <label class="field w-28">
            {{ t('patchEditor.cups.fromPlace') }}
            <input v-model.number="entry.places[0]" type="number" min="1" />
          </label>
          <label class="field w-28">
            {{ t('patchEditor.cups.toPlace') }}
            <input v-model.number="entry.places[1]" type="number" min="1" />
          </label>
          <label class="field flex-1 min-w-48">
            {{ t('patchEditor.cups.firstEditionIds') }}
            <input
              :value="entry.clubIds?.join(', ')"
              type="text"
              @change="entry.clubIds = idsIn(textOf($event))"
            />
          </label>
        </template>
      </template>
      <template v-else-if="entry.from === 'cup'">
        <label class="field w-56">
          {{ t('patchEditor.cups.cup') }}
          <select v-model="entry.cupId">
            <option v-for="cup in cups" :key="cup.id" :value="cup.id">{{ cup.name }}</option>
          </select>
        </label>
        <label class="field w-32">
          {{ t('patchEditor.cups.titlePlace') }}
          <select :value="entry.place ?? 'champion'" @change="setTitlePlace(entry, textOf($event))">
            <option value="champion">{{ t('patchEditor.cups.champion') }}</option>
            <option value="runnerUp">{{ t('patchEditor.cups.runnerUp') }}</option>
          </select>
        </label>
        <label class="field w-56">
          {{ t('patchEditor.cups.heirLeague') }}
          <select :value="entry.leagueId ?? ''" @change="setHeirLeague(entry, textOf($event))">
            <option value="">{{ t('patchEditor.cups.noLeague') }}</option>
            <option v-for="league in leagues" :key="league.id" :value="league.id">
              {{ league.name }}
            </option>
          </select>
        </label>
        <label class="field flex-1 min-w-48">
          {{ t('patchEditor.cups.championIds') }}
          <input
            :value="entry.clubIds?.join(', ')"
            type="text"
            @change="entry.clubIds = idsIn(textOf($event))"
          />
        </label>
      </template>
      <template v-else-if="entry.from === 'champions' || entry.from === 'cupPhase'">
        <label class="field w-56">
          {{ t('patchEditor.cups.cup') }}
          <select v-model="entry.cupId">
            <option v-for="cup in cups" :key="cup.id" :value="cup.id">{{ cup.name }}</option>
          </select>
        </label>
        <label class="field w-28">
          {{ t('patchEditor.cups.count') }}
          <input v-model.number="entry.clubs" type="number" min="1" />
        </label>
        <template v-if="entry.from === 'champions'">
          <label class="field w-28">
            {{ t('patchEditor.cups.editions') }}
            <input v-model.number="entry.editions" type="number" min="1" />
          </label>
          <label class="field w-28">
            {{ t('patchEditor.cups.perCountry') }}
            <input
              :value="entry.perCountry ?? ''"
              type="number"
              min="1"
              :placeholder="t('patchEditor.fields.noLimit')"
              @change="setPerCountry(entry, Number(textOf($event)))"
            />
          </label>
          <label class="field flex-1 min-w-48">
            {{ t('patchEditor.cups.firstEditionIds') }}
            <input
              :value="entry.clubIds?.join(', ')"
              type="text"
              @change="entry.clubIds = idsIn(textOf($event))"
            />
          </label>
        </template>
        <template v-else>
          <label class="field w-28">
            {{ t('patchEditor.cups.leavingPhase') }}
            <input v-model.number="entry.phase" type="number" min="1" />
          </label>
          <label class="field w-40">
            {{ t('patchEditor.cups.places') }}
            <select
              :value="entry.places ? 'some' : 'all'"
              @change="setLeavingPlaces(entry, textOf($event) === 'some')"
            >
              <option value="all">{{ t('patchEditor.cups.everyEliminated') }}</option>
              <option value="some">{{ t('patchEditor.cups.byPlace') }}</option>
            </select>
          </label>
          <template v-if="entry.places">
            <label class="field w-28">
              {{ t('patchEditor.cups.fromPlace') }}
              <input v-model.number="entry.places[0]" type="number" min="1" />
            </label>
            <label class="field w-28">
              {{ t('patchEditor.cups.toPlace') }}
              <input v-model.number="entry.places[1]" type="number" min="1" />
            </label>
          </template>
        </template>
      </template>
      <label v-else-if="entry.from === 'clubs'" class="field flex-1 min-w-48">
        {{ t('patchEditor.cups.clubIds') }}
        <input
          :value="entry.clubIds.join(', ')"
          type="text"
          @change="entry.clubIds = idsIn(textOf($event))"
        />
      </label>
      <label v-else class="field w-28">
        {{ t('patchEditor.cups.count') }}
        <input v-model.number="entry.clubs" type="number" min="1" />
      </label>
      <label v-if="entry.from === 'winners'" class="field flex-1 min-w-48">
        {{ t('patchEditor.cups.winnerIds') }}
        <input
          :value="entry.clubIds?.join(', ')"
          type="text"
          @change="entry.clubIds = idsIn(textOf($event))"
        />
      </label>
      <BaseButton
        variant="ghost"
        radius="control"
        :aria-label="t('patchEditor.cups.removeEntry')"
        @click="entries?.splice(i, 1)"
      >
        ✕
      </BaseButton>
    </div>
    <button
      type="button"
      class="self-start text-xs font-semibold text-primary hover:underline"
      @click="entries = [...(entries ?? []), { from: 'ranking', clubs: 2 }]"
    >
      + {{ t('patchEditor.cups.addEntry') }}
    </button>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { CupDefinition, CupEntry } from '@eleven/shared-types'
import type { DatabaseLeagueDefinition } from '@eleven/database-schema'
import BaseButton from '@/components/base/BaseButton.vue'

const props = defineProps<{
  leagues: DatabaseLeagueDefinition[]
  cups: Pick<CupDefinition, 'id' | 'name'>[]
}>()

const entries = defineModel<CupEntry[] | undefined>('entries', { required: true })

const { t } = useI18n()

const textOf = (event: Event) => (event.target as HTMLInputElement | HTMLSelectElement).value
const idsIn = (text: string) =>
  text
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean)

function newEntry(from: CupEntry['from'], clubs: number): CupEntry {
  if (from === 'league') return { from, leagueId: props.leagues[0]?.id ?? '' }
  if (from === 'cup') return { from, cupId: props.cups[0]?.id ?? '', leagueId: props.leagues[0]?.id ?? '' }
  if (from === 'champions') return { from, cupId: props.cups[0]?.id ?? '', editions: 4, clubs }
  if (from === 'cupPhase') return { from, cupId: props.cups[0]?.id ?? '', phase: 1, clubs }
  return from === 'clubs' ? { from, clubIds: [] } : { from, clubs }
}

function setSource(index: number, from: CupEntry['from']) {
  const current = entries.value?.[index]
  const clubs = current && 'clubs' in current ? current.clubs : 2
  entries.value?.splice(index, 1, newEntry(from, clubs))
}

function setHeirLeague(entry: Extract<CupEntry, { from: 'cup' }>, leagueId: string) {
  if (leagueId) entry.leagueId = leagueId
  else delete entry.leagueId
}

function setTitlePlace(entry: Extract<CupEntry, { from: 'cup' }>, place: string) {
  if (place === 'runnerUp') entry.place = place
  else delete entry.place
}

function setPerCountry(entry: Extract<CupEntry, { from: 'champions' }>, limit: number) {
  if (limit > 0) entry.perCountry = limit
  else delete entry.perCountry
}

function setLeavingPlaces(entry: Extract<CupEntry, { from: 'cupPhase' }>, byPlace: boolean) {
  if (byPlace) entry.places = [3, 3]
  else delete entry.places
}

function setPlaces(entry: Extract<CupEntry, { from: 'league' }>, byPlace: boolean) {
  if (byPlace) entry.places = [1, 4]
  else {
    delete entry.places
    delete entry.clubIds
  }
}
</script>

<style scoped src="./cup-fields.css"></style>
