<template>
  <div class="fields">
    <label class="field">
      {{ t('patchEditor.cups.phaseName') }}
      <input v-model="phase.name" type="text" :placeholder="defaultPhaseName(t, cup.phases, number)" />
    </label>
    <label class="field">
      {{ t('patchEditor.cups.kind') }}
      <select :value="kind" @change="setKind(textOf($event) as CupPhaseKind)">
        <option v-for="option in KINDS" :key="option" :value="option">
          {{ t(`patchEditor.cups.kinds.${option}`) }}
        </option>
      </select>
    </label>

    <template v-if="kind === 'knockout'">
      <label class="field">
        {{ t('patchEditor.cups.draw') }}
        <select :value="draw" @change="setDraw(textOf($event))">
          <option v-for="option in DRAWS" :key="option" :value="option">
            {{ t(`patchEditor.cups.draws.${option}`) }}
          </option>
        </select>
        <span v-if="phase.regional" class="flex items-center gap-2 pt-1">
          <input
            v-model="phase.avoidSameState"
            type="checkbox"
            :aria-label="t('patchEditor.cups.avoidSameState')"
          />
          {{ t('patchEditor.cups.avoidSameState') }}
        </span>
      </label>
      <label class="field">
        {{ t('patchEditor.cups.legs') }}
        <select :value="phase.weeks.length" @change="setLegs(Number(textOf($event)))">
          <option :value="1">{{ t('patchEditor.cups.oneLeg') }}</option>
          <option :value="2">{{ t('patchEditor.cups.twoLegs') }}</option>
        </select>
        <span class="flex items-center gap-2 pt-1">
          <input
            v-model="phase.extraTime"
            type="checkbox"
            :aria-label="t('patchEditor.cups.extraTime')"
          />
          {{ t('patchEditor.cups.extraTime') }}
        </span>
      </label>
      <EditorNumber
        v-for="(week, leg) in phase.weeks"
        :key="leg"
        :label="t(`patchEditor.cups.${legLabel(leg)}`)"
        :model-value="week"
        :max="LAST_WEEK"
        :hint="dayHint(week)"
        required
        @update:model-value="phase.weeks[leg] = $event ?? week"
      />
    </template>

    <template v-else>
      <template v-if="kind === 'groups'">
        <EditorNumber
          :label="t('patchEditor.cups.groups')"
          :model-value="phase.groups ?? 1"
          :min="1"
          required
          @update:model-value="setGroups($event ?? 1)"
        />
        <label class="field">
          {{ t('patchEditor.cups.turns') }}
          <select :value="phase.turns ?? 1" @change="setTurns(Number(textOf($event)))">
            <option :value="1">{{ t('patchEditor.cups.oneTurn') }}</option>
            <option :value="2">{{ t('patchEditor.cups.twoTurns') }}</option>
          </select>
        </label>
      </template>
      <EditorNumber
        v-else
        :label="t('patchEditor.cups.matchesPerClub')"
        :model-value="phase.weeks.length"
        :min="1"
        required
        @update:model-value="fillWeeks($event ?? 1)"
      />
      <EditorNumber
        :label="t('patchEditor.cups.firstMatchday')"
        :model-value="phase.weeks[0]"
        :max="LAST_WEEK"
        :hint="dayHint(phase.weeks[0])"
        required
        @update:model-value="moveTo($event ?? 0)"
      />
      <label class="field">
        {{ t('patchEditor.cups.interval') }}
        <select :value="interval ?? 'custom'" @change="setInterval(textOf($event))">
          <option v-for="weeks in INTERVALS" :key="weeks" :value="weeks">
            {{ t('patchEditor.cups.everyWeeks', { count: weeks }, weeks) }}
          </option>
          <option value="custom">{{ t('patchEditor.cups.customWeeks') }}</option>
        </select>
      </label>
    </template>
  </div>

  <label v-if="kind !== 'knockout' && (interval === null || isCustom)" class="field">
    {{ t('patchEditor.cups.matchdayWeeks', { count: phase.weeks.length }) }}
    <input :value="phase.weeks.join(', ')" type="text" @change="setWeeks" />
    <span class="hint">{{ phase.weeks.map(dayOf).filter(Boolean).join(' • ') }}</span>
  </label>
  <div v-if="kind === 'groups' && phase.weeks.length !== neededMatchdays">
    <RowButton icon="event_repeat" tone="primary" @click="fillWeeks(neededMatchdays)">
      {{ t('patchEditor.cups.fillWeeks', { count: neededMatchdays }) }}
    </RowButton>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { CupDefinition, CupPhase, CupPhaseKind } from '@eleven/shared-types'
import { groupMatchdays, phaseKind } from '@eleven/simulation-engine'
import RowButton from '@/components/app/RowButton.vue'
import { usePatchEditorContext } from '@/composables/usePatchEditor'
import { cupWeekDay, defaultPhaseName } from '@/utils/cupText'
import { weekInterval, weeksFrom } from '@/utils/cupTemplates'
import EditorNumber from './EditorNumber.vue'

const KINDS: CupPhaseKind[] = ['knockout', 'groups', 'swiss']
const DRAWS = ['open', 'seeded', 'regional'] as const
const INTERVALS = [1, 2, 3, 4]
const DEFAULT_MATCHDAYS = 8
const LAST_WEEK = 51

const props = defineProps<{ cup: CupDefinition; number: number; size: number }>()
const phase = defineModel<CupPhase>('phase', { required: true })

const { t } = useI18n()
const { startDate } = usePatchEditorContext()

const kind = computed(() => phaseKind(phase.value))
const draw = computed(() => (phase.value.regional ? 'regional' : (phase.value.draw ?? 'open')))
const neededMatchdays = computed(() => groupMatchdays(phase.value, props.size))
/** Weeks between matchdays, or null when it changes along the phase. */
const interval = computed(() => {
  const weeks = weekInterval(phase.value.weeks)
  return weeks !== null && INTERVALS.includes(weeks) ? weeks : null
})
/** The weeks are being chosen one by one, even while they still are regular. */
const isCustom = ref(false)

const textOf = (event: Event) => (event.target as HTMLInputElement | HTMLSelectElement).value
const dayOf = (week: number) => cupWeekDay(props.cup, startDate.value, week)
const dayHint = (week: number | undefined) => {
  const day = week === undefined ? '' : dayOf(week)
  return day ? t('patchEditor.cups.weekDay', { day }) : undefined
}
const legLabel = (leg: number) =>
  phase.value.weeks.length === 1 ? 'week' : leg === 0 ? 'firstWeek' : 'secondWeek'

/** Keeps the first week and the interval between matchdays. */
function fillWeeks(count: number) {
  const [first = 0, second = first + 1] = phase.value.weeks
  phase.value.weeks = weeksFrom(first, Math.max(1, count || 1), Math.max(1, second - first))
}

function moveTo(first: number) {
  const change = first - (phase.value.weeks[0] ?? 0)
  phase.value.weeks = phase.value.weeks.map((week) => week + change)
}

function setInterval(value: string) {
  isCustom.value = value === 'custom'
  if (isCustom.value) return
  const { weeks } = phase.value
  phase.value.weeks = weeksFrom(weeks[0] ?? 0, weeks.length, Number(value))
}

function setWeeks(event: Event) {
  const weeks = textOf(event)
    .split(',')
    .map((item) => Number.parseInt(item, 10))
    .filter((week) => week >= 0)
  if (weeks.length > 0) phase.value.weeks = weeks
  else (event.target as HTMLInputElement).value = phase.value.weeks.join(', ')
}

function setKind(next: CupPhaseKind) {
  phase.value.kind = next
  if (next !== 'knockout') delete phase.value.extraTime
  phase.value.weeks = phase.value.weeks.slice(0, 1)
  isCustom.value = false
  if (next === 'knockout') {
    delete phase.value.qualify
    delete phase.value.winPrize
    delete phase.value.drawPrize
    return
  }
  if (next === 'groups') phase.value.groups ??= 1
  if (props.number < props.cup.phases.length) phase.value.qualify ??= [{ places: [1, 2] }]
  fillWeeks(
    next === 'groups' ? neededMatchdays.value : Math.min(DEFAULT_MATCHDAYS, props.size - 1),
  )
}

function setLegs(legs: number) {
  const [first = 0] = phase.value.weeks
  phase.value.weeks = weeksFrom(first, legs)
}

function setGroups(groups: number) {
  phase.value.groups = groups
  fillWeeks(neededMatchdays.value)
}

function setTurns(turns: number) {
  phase.value.turns = turns === 2 ? 2 : 1
  fillWeeks(neededMatchdays.value)
}

function setDraw(value: string) {
  phase.value.draw = value === 'seeded' ? 'seeded' : 'open'
  phase.value.regional = value === 'regional'
}
</script>

<style scoped src="./editor-fields.css"></style>
