<template>
  <div>
    <ol class="flex flex-col gap-2">
      <EditorCupPhase
        v-for="(_, index) in own.phases"
        :key="index"
        v-model:phase="own.phases[index]!"
        :cup="cup"
        :number="index + 1"
        :size="sizes[index] ?? 0"
        :is-open="openIndex === index"
        :has-problem="problemPhase === index + 1"
        @toggle="openIndex = openIndex === index ? -1 : index"
        @remove="removePhase(index)"
      />
    </ol>
    <BaseButton class="mt-3" variant="ghost" radius="control" @click="addPhase">
      + {{ t('patchEditor.cups.addPhase') }}
    </BaseButton>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { CupDefinition } from '@eleven/shared-types'
import { cupPhaseSizes } from '@eleven/simulation-engine'
import BaseButton from '@/components/base/BaseButton.vue'
import { usePatchEditorContext } from '@/composables/usePatchEditor'
import { leagueClubIds } from '@/utils/cupStatus'
import { assignOptional } from '@/utils/optional'
import EditorCupPhase from './EditorCupPhase.vue'

const props = defineProps<{
  cup: CupDefinition
  /** Number of the phase that stops the cup from being played, or 0. */
  problemPhase: number
}>()

const { t } = useI18n()
const { leagues, clubs } = usePatchEditorContext()

const own = computed(() => props.cup)
/** One at a time, so that the others remain a summary of the whole cup. */
const openIndex = ref(-1)
const sizes = computed(() =>
  cupPhaseSizes(
    props.cup.phases,
    (id) => leagueClubIds(leagues.value, clubs.value, id).length,
  ),
)

function addPhase() {
  const { phases } = own.value
  const lastWeek = phases.at(-1)?.weeks.at(-1) ?? -1
  phases.push({ weeks: [lastWeek + 1] })
  openIndex.value = phases.length - 1
}

/** The phases after the removed one change number, so whatever points to them has to follow. */
function removePhase(index: number) {
  const { phases, discipline, championPhase } = own.value
  const removed = index + 1
  phases.splice(index, 1)
  for (const { qualify = [] } of phases) {
    for (const rule of qualify) {
      if (rule.phase !== undefined && rule.phase > removed) rule.phase -= 1
    }
  }
  const renumber = (number: number) => (number > removed ? number - 1 : number)
  if (championPhase) {
    const next = championPhase === removed ? undefined : renumber(championPhase)
    assignOptional(own.value, 'championPhase', next)
  }
  if (discipline?.clearYellowsAfterRound) {
    discipline.clearYellowsAfterRound = [discipline.clearYellowsAfterRound]
      .flat()
      .filter((number) => number !== removed)
      .map(renumber)
  }
  openIndex.value = -1
}
</script>
