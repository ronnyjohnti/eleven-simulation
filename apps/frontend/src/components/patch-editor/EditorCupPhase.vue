<template>
  <li class="p-3 rounded-lg bg-surface-container-low flex flex-col gap-3">
    <div class="flex flex-wrap items-end gap-3">
      <div class="w-32">
        <strong class="block text-sm text-on-surface">
          {{ t('competitions.stages.round', { n: number }) }}
        </strong>
        <span class="text-xs text-on-surface-variant">
          {{ t('competitions.clubCount', { count: size }) }}
        </span>
      </div>
      <label class="field w-44">
        {{ t('patchEditor.cups.phaseName') }}
        <input v-model="phase.name" type="text" :placeholder="defaultName" />
      </label>
      <label class="field w-44">
        {{ t('patchEditor.cups.kind') }}
        <select :value="kind" @change="setKind(textOf($event) as CupPhaseKind)">
          <option v-for="option in KINDS" :key="option" :value="option">
            {{ t(`patchEditor.cups.kinds.${option}`) }}
          </option>
        </select>
      </label>

      <template v-if="kind === 'knockout'">
        <label class="field w-36">
          {{ t('patchEditor.cups.legs') }}
          <select :value="phase.weeks.length" @change="setLegs(Number(textOf($event)))">
            <option :value="1">{{ t('patchEditor.cups.oneLeg') }}</option>
            <option :value="2">{{ t('patchEditor.cups.twoLegs') }}</option>
          </select>
        </label>
        <label class="field w-28">
          {{ t(`patchEditor.cups.${phase.weeks.length === 2 ? 'firstWeek' : 'week'}`) }}
          <input v-model.number="phase.weeks[0]" type="number" min="0" max="51" />
        </label>
        <label v-if="phase.weeks.length === 2" class="field w-28">
          {{ t('patchEditor.cups.secondWeek') }}
          <input v-model.number="phase.weeks[1]" type="number" min="0" max="51" />
        </label>
        <label class="field w-52">
          {{ t('patchEditor.cups.draw') }}
          <select :value="draw" @change="setDraw(textOf($event))">
            <option v-for="option in DRAWS" :key="option" :value="option">
              {{ t(`patchEditor.cups.draws.${option}`) }}
            </option>
          </select>
        </label>
        <label v-if="phase.regional" class="flex items-center gap-2 text-xs text-on-surface py-2">
          <input v-model="phase.avoidSameState" type="checkbox" />
          {{ t('patchEditor.cups.avoidSameState') }}
        </label>
      </template>

      <template v-else>
        <template v-if="kind === 'groups'">
          <label class="field w-24">
            {{ t('patchEditor.cups.groups') }}
            <input
              :value="phase.groups ?? 1"
              type="number"
              min="1"
              @change="setGroups(Number(textOf($event)))"
            />
          </label>
          <label class="field w-40">
            {{ t('patchEditor.cups.turns') }}
            <select :value="phase.turns ?? 1" @change="setTurns(Number(textOf($event)))">
              <option :value="1">{{ t('patchEditor.cups.oneTurn') }}</option>
              <option :value="2">{{ t('patchEditor.cups.twoTurns') }}</option>
            </select>
          </label>
        </template>
        <label v-else class="field w-36">
          {{ t('patchEditor.cups.matchesPerClub') }}
          <input
            :value="phase.weeks.length"
            type="number"
            min="1"
            @change="fillWeeks(Number(textOf($event)))"
          />
        </label>
        <label class="field flex-1 min-w-52">
          {{ t('patchEditor.cups.matchdayWeeks', { count: phase.weeks.length }) }}
          <input
            :value="phase.weeks.join(', ')"
            type="text"
            @change="phase.weeks = weeksIn(textOf($event))"
          />
        </label>
        <BaseButton
          v-if="kind === 'groups' && phase.weeks.length !== neededMatchdays"
          variant="ghost"
          radius="control"
          @click="fillWeeks(neededMatchdays)"
        >
          {{ t('patchEditor.cups.fillWeeks', { count: neededMatchdays }) }}
        </BaseButton>
      </template>

      <BaseButton
        class="ml-auto"
        variant="ghost"
        radius="control"
        :aria-label="t('patchEditor.cups.removePhase', { n: number })"
        @click="$emit('remove')"
      >
        ✕
      </BaseButton>
    </div>

    <div class="flex flex-wrap items-end gap-3">
      <label v-for="prize in prizes" :key="prize" class="field w-44">
        {{ t(`patchEditor.cups.${prize}`) }}
        <input
          :value="phase[prize] ?? ''"
          type="number"
          min="0"
          step="50000"
          @change="setPrize(prize, Number(textOf($event)))"
        />
      </label>
    </div>

    <EditorCupQualify
      v-if="kind !== 'knockout'"
      v-model:qualify="phase.qualify"
      :number="number"
      :phase-count="phases.length"
    />
    <EditorCupEntries v-model:entries="phase.entries" :leagues="leagues" :cups="cups" />
  </li>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { CupDefinition, CupPhase, CupPhaseKind } from '@eleven/shared-types'
import type { DatabaseLeagueDefinition } from '@eleven/database-schema'
import { getCupStage, groupMatchdays, phaseKind } from '@eleven/simulation-engine'
import BaseButton from '@/components/base/BaseButton.vue'
import { weeksFrom } from '@/utils/cupTemplates'
import EditorCupEntries from './EditorCupEntries.vue'
import EditorCupQualify from './EditorCupQualify.vue'

const KINDS: CupPhaseKind[] = ['knockout', 'groups', 'swiss']
const DRAWS = ['open', 'seeded', 'regional'] as const
const DEFAULT_MATCHDAYS = 8

const props = defineProps<{
  number: number
  phases: CupPhase[]
  /** Clubs that play the phase. */
  size: number
  leagues: DatabaseLeagueDefinition[]
  cups: Pick<CupDefinition, 'id' | 'name'>[]
}>()
defineEmits<{ remove: [] }>()

const phase = defineModel<CupPhase>('phase', { required: true })

const { t } = useI18n()

const kind = computed(() => phaseKind(phase.value))
const draw = computed(() => (phase.value.regional ? 'regional' : (phase.value.draw ?? 'open')))
const neededMatchdays = computed(() => groupMatchdays(phase.value, props.size))
const prizes = computed(() =>
  kind.value === 'knockout'
    ? (['prize'] as const)
    : (['prize', 'winPrize', 'drawPrize'] as const),
)
const defaultName = computed(() =>
  t(
    `competitions.stages.${getCupStage(
      { clubIds: [], rules: { cupPhases: props.phases } },
      props.number,
    )}`,
    { n: props.number },
  ),
)

const textOf = (event: Event) => (event.target as HTMLInputElement | HTMLSelectElement).value
const weeksIn = (text: string) =>
  text
    .split(',')
    .map((item) => Number.parseInt(item, 10))
    .filter((week) => week >= 0)

/** Keeps the first week and the interval between matchdays. */
function fillWeeks(count: number) {
  const [first = 0, second = first + 1] = phase.value.weeks
  phase.value.weeks = weeksFrom(first, Math.max(1, count || 1), Math.max(1, second - first))
}

function setKind(next: CupPhaseKind) {
  phase.value.kind = next
  if (next === 'knockout') {
    phase.value.weeks = phase.value.weeks.slice(0, 1)
    delete phase.value.qualify
    delete phase.value.winPrize
    delete phase.value.drawPrize
    return
  }
  if (next === 'groups') phase.value.groups ??= 1
  if (props.number < props.phases.length) phase.value.qualify ??= [{ places: [1, 2] }]
  phase.value.weeks = phase.value.weeks.slice(0, 1)
  fillWeeks(
    next === 'groups' ? neededMatchdays.value : Math.min(DEFAULT_MATCHDAYS, props.size - 1),
  )
}

function setLegs(legs: number) {
  const [first = 0] = phase.value.weeks
  phase.value.weeks = weeksFrom(first, legs)
}

function setGroups(groups: number) {
  phase.value.groups = Math.max(1, groups || 1)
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

function setPrize(key: 'prize' | 'winPrize' | 'drawPrize', amount: number) {
  if (amount > 0) phase.value[key] = amount
  else delete phase.value[key]
}
</script>

<style scoped src="./cup-fields.css"></style>
