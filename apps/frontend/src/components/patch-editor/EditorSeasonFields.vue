<template>
  <label v-for="key in days" :key="key" class="field">
    {{ t(`patchEditor.season.${key}`) }}
    <input
      :value="toDayMonth(season?.[key])"
      type="text"
      inputmode="numeric"
      maxlength="5"
      :placeholder="t('patchEditor.season.format')"
      @change="setDay(key, $event)"
    />
  </label>
  <template v-if="kind === 'cup'">
    <label class="field">
      {{ t('patchEditor.season.everyYears') }}
      <input
        :value="season?.everyYears ?? 1"
        type="number"
        min="1"
        max="10"
        @change="setNumber('everyYears', $event)"
      />
    </label>
    <label v-if="(season?.everyYears ?? 1) > 1" class="field">
      {{ t('patchEditor.season.editionYear') }}
      <input
        :value="season?.editionYear ?? ''"
        type="number"
        min="1900"
        @change="setNumber('editionYear', $event)"
      />
    </label>
  </template>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { CompetitionSeason } from '@eleven/shared-types'
import { DEFAULT_SEASON } from '@eleven/simulation-engine'
import { toDayMonth, toMonthDay } from '@/utils/monthDay'

const props = defineProps<{ kind: 'league' | 'cup' }>()
const season = defineModel<CompetitionSeason | undefined>('season', { required: true })

const { t } = useI18n()

const days = computed(() =>
  props.kind === 'league'
    ? (['start', 'firstMatch', 'lastMatch'] as const)
    : (['start', 'firstMatch'] as const),
)

function setDay(key: 'start' | 'firstMatch' | 'lastMatch', event: Event) {
  const input = event.target as HTMLInputElement
  const day = toMonthDay(input.value)
  if (input.value.trim() !== '' && !day) {
    // Not a day of the year: the field goes back to the one it had
    input.value = toDayMonth(season.value?.[key])
    return
  }
  const next = { ...(season.value ?? DEFAULT_SEASON) }
  if (day) next[key] = day
  else if (key === 'start') next.start = DEFAULT_SEASON.start
  else delete next[key]
  season.value = next
}

function setNumber(key: 'everyYears' | 'editionYear', event: Event) {
  const value = Number((event.target as HTMLInputElement).value)
  const next = { ...(season.value ?? DEFAULT_SEASON) }
  if (value > 0) next[key] = Math.round(value)
  else delete next[key]
  season.value = next
}
</script>

<style scoped src="./editor-fields.css"></style>
