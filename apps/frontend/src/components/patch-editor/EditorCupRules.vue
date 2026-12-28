<template>
  <div class="flex flex-col gap-6">
    <EditorBlock :title="t('patchEditor.cups.squadRules')">
      <div class="fields">
        <EditorNumber
          :label="t('patchEditor.cups.foreignPlayerLimit')"
          :model-value="cup.foreignPlayerLimit"
          :placeholder="t('patchEditor.fields.noLimit')"
          @update:model-value="own.foreignPlayerLimit = $event ?? null"
        />
        <EditorNumber
          :label="t('patchEditor.cups.yellowCards')"
          :model-value="cup.discipline?.yellowCardBans[0]?.yellowCards"
          :min="1"
          required
          @update:model-value="setYellowCards"
        />
        <EditorNumber
          :label="t('patchEditor.cups.repeatEvery')"
          :model-value="cup.discipline?.repeatEvery"
          :min="1"
          :placeholder="t('patchEditor.cups.neverAgain')"
          @update:model-value="setRepeat"
        />
      </div>
    </EditorBlock>

    <EditorBlock :title="t('patchEditor.cups.clearYellows')">
      <div class="flex flex-wrap gap-x-5 gap-y-2">
        <label v-for="(_, index) in cup.phases" :key="index" class="check">
          <input
            type="checkbox"
            :checked="clearedAfter.includes(index + 1)"
            @change="toggleCleared(index + 1)"
          />
          {{ index + 1 }}. {{ phaseName(t, cup.phases, index + 1) }}
        </label>
      </div>
    </EditorBlock>

    <EditorBlock
      :title="t('patchEditor.cups.championPhase')"
      :hint="t('patchEditor.cups.championPhaseHint')"
    >
      <select
        class="max-w-xs"
        :value="cup.championPhase ?? ''"
        :aria-label="t('patchEditor.cups.championPhase')"
        @change="setChampionPhase"
      >
        <option value="">{{ t('patchEditor.cups.noChampionPhase') }}</option>
        <option v-for="(_, index) in cup.phases" :key="index" :value="index + 1">
          {{ index + 1 }}. {{ phaseName(t, cup.phases, index + 1) }}
        </option>
      </select>
    </EditorBlock>

    <EditorBlock v-if="otherCups.length" :title="t('patchEditor.cups.notInCups')">
      <div class="flex flex-wrap gap-x-5 gap-y-2">
        <label v-for="other in otherCups" :key="other.id" class="check">
          <input
            type="checkbox"
            :checked="cup.notInCups?.includes(other.id)"
            @change="toggleCup(other.id)"
          />
          {{ other.name }}
        </label>
      </div>
    </EditorBlock>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { CupDefinition, DisciplineRules } from '@eleven/shared-types'
import { usePatchEditorContext } from '@/composables/usePatchEditor'
import { phaseName } from '@/utils/cupText'
import { assignOptional } from '@/utils/optional'
import EditorBlock from './EditorBlock.vue'
import EditorNumber from './EditorNumber.vue'

const DEFAULT_DISCIPLINE: DisciplineRules = {
  yellowCardBans: [{ yellowCards: 3, matches: 1 }],
  repeatEvery: 3,
}

const props = defineProps<{ cup: CupDefinition }>()

const { t } = useI18n()
const { cups } = usePatchEditorContext()

const own = computed(() => props.cup)
const otherCups = computed(() => {
  const others = cups.value.filter(({ id }) => id !== props.cup.id)
  // A cup that left the base stays here to be taken out
  const gone = (props.cup.notInCups ?? []).filter((id) => !cups.value.some((cup) => cup.id === id))
  return [...others, ...gone.map((id) => ({ id, name: id }))]
})
const clearedAfter = computed(() =>
  [props.cup.discipline?.clearYellowsAfterRound ?? []].flat(),
)

const toggled = <T,>(list: T[], item: T) =>
  list.includes(item) ? list.filter((other) => other !== item) : [...list, item]

/** The first ban changes; the others that the cup may have remain. */
function setYellowCards(yellowCards: number | undefined) {
  if (!yellowCards) return
  const rules = props.cup.discipline ?? DEFAULT_DISCIPLINE
  const [first, ...others] = rules.yellowCardBans
  own.value.discipline = {
    ...rules,
    yellowCardBans: [{ matches: 1, ...first, yellowCards }, ...others],
    // A ban at every so many cards keeps being so
    ...(rules.repeatEvery === first?.yellowCards ? { repeatEvery: yellowCards } : {}),
  }
}

function setRepeat(repeatEvery: number | undefined) {
  const rules = { ...(props.cup.discipline ?? DEFAULT_DISCIPLINE) }
  assignOptional(rules, 'repeatEvery', repeatEvery)
  own.value.discipline = rules
}

function toggleCleared(phase: number) {
  own.value.discipline = {
    ...(props.cup.discipline ?? DEFAULT_DISCIPLINE),
    clearYellowsAfterRound: toggled(clearedAfter.value, phase).sort((a, b) => a - b),
  }
}

function toggleCup(id: string) {
  own.value.notInCups = toggled(props.cup.notInCups ?? [], id)
}

function setChampionPhase(event: Event) {
  const phase = Number((event.target as HTMLSelectElement).value)
  assignOptional(own.value, 'championPhase', phase || undefined)
}
</script>

<style scoped src="./editor-fields.css"></style>
<style scoped>
.check {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--color-text);
  cursor: pointer;
}
</style>
