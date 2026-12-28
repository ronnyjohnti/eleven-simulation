<template>
  <div class="flex flex-col gap-3">
    <p v-if="!club.trophies?.length" class="py-6 text-center text-sm text-on-surface-variant">
      {{ t('patchEditor.fields.noTrophies') }}
    </p>
    <div
      v-for="(trophy, index) in club.trophies"
      :key="trophy.id"
      class="flex flex-wrap items-end gap-3 p-3 rounded-xl bg-surface-container-low"
    >
      <div class="field w-60">
        {{ t('patchEditor.titles.competition') }}
        <SearchSelector
          :label="t('patchEditor.titles.competition')"
          :model-value="trophy.competitionId"
          :options="competitions"
          :placeholder="t('patchEditor.titles.otherCompetition')"
          :clear-label="t('patchEditor.titles.otherCompetition')"
          @update:model-value="setCompetition(trophy, $event)"
        />
      </div>
      <label class="field flex-1 min-w-48">
        {{ t('patchEditor.titles.name') }}
        <input v-model="trophy.name" type="text" />
      </label>
      <EditorTitleType v-model="trophy.type" class="w-44" />
      <EditorNumber
        v-model="trophy.year"
        class="w-28"
        :label="t('patchEditor.fields.year')"
        :min="1850"
        :max="2200"
        required
      />
      <RowButton
        icon="close"
        tone="danger"
        :aria-label="t('patchEditor.titles.remove')"
        @click="remove(index)"
      />
    </div>
    <div>
      <RowButton icon="add" @click="add">{{ t('patchEditor.fields.addTrophy') }}</RowButton>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { ClubTrophy, TitleType } from '@eleven/shared-types'
import RowButton from '@/components/app/RowButton.vue'
import SearchSelector from '@/components/app/SearchSelector.vue'
import { usePatchEditorContext, type EditorClub } from '@/composables/usePatchEditor'
import { competitionCatalog } from '@/utils/competitionCatalog'
import EditorNumber from './EditorNumber.vue'
import EditorTitleType from './EditorTitleType.vue'

const props = defineProps<{ club: EditorClub }>()

const { t } = useI18n()
const { leagues, cups, clubs, startDate, touch } = usePatchEditorContext()

const own = computed(() => props.club)
const competitions = computed(() =>
  competitionCatalog(leagues.value, cups.value, clubs.value).map((item) => {
    const cup = cups.value.find(({ id }) => id === item.id)
    const league = leagues.value.find(({ id }) => id === item.id)
    let type: TitleType = item.type === 'league' ? 'national' : 'cup'
    if (cup?.states?.length) type = 'regional'
    else if (item.scope === 'continental') type = 'continental'
    else if (item.scope === 'world') type = 'intercontinental'
    return { id: item.id, name: item.name, type: cup?.titleType ?? league?.titleType ?? type }
  }),
)

function setCompetition(trophy: ClubTrophy, id: string) {
  const competition = competitions.value.find((item) => item.id === id)
  if (!competition) {
    delete trophy.competitionId
    return
  }
  trophy.competitionId = id
  trophy.name = competition.name
  trophy.type = competition.type
}

function add() {
  const trophies = own.value.trophies ?? []
  own.value.trophies = [
    ...trophies,
    {
      id: `trophy-${Date.now()}`,
      name: t('patchEditor.fields.newTrophy'),
      year: new Date(startDate.value).getUTCFullYear() - 1,
      type: 'national',
    },
  ]
  touch()
}

function remove(index: number) {
  own.value.trophies?.splice(index, 1)
  touch()
}
</script>

<style scoped src="./editor-fields.css"></style>
