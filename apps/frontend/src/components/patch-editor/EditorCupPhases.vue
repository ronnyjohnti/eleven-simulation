<template>
  <div>
    <h3 class="font-semibold text-sm text-on-surface mb-2">{{ t('patchEditor.cups.phases') }}</h3>
    <ol class="flex flex-col gap-2">
      <EditorCupPhase
        v-for="(phase, index) in phases"
        :key="index"
        v-model:phase="phases[index]!"
        :number="index + 1"
        :phases="phases"
        :size="sizes[index] ?? 0"
        :leagues="leagues"
        :cups="cups"
        @remove="removePhase(index)"
      />
    </ol>
    <BaseButton class="mt-3" variant="ghost" radius="control" @click="addPhase">
      + {{ t('patchEditor.cups.addPhase') }}
    </BaseButton>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { CupDefinition, CupPhase } from '@eleven/shared-types'
import type { DatabaseLeagueDefinition } from '@eleven/database-schema'
import { cupPhaseSizes } from '@eleven/simulation-engine'
import BaseButton from '@/components/base/BaseButton.vue'
import EditorCupPhase from './EditorCupPhase.vue'

const props = defineProps<{
  leagues: DatabaseLeagueDefinition[]
  cups: Pick<CupDefinition, 'id' | 'name'>[]
  leagueSize: (leagueId: string) => number
}>()

const phases = defineModel<CupPhase[]>('phases', { required: true })

const { t } = useI18n()

const sizes = computed(() => cupPhaseSizes(phases.value, props.leagueSize))

function addPhase() {
  const lastWeek = phases.value.at(-1)?.weeks.at(-1) ?? -1
  phases.value.push({ weeks: [lastWeek + 1] })
}

/** The phases after the removed one change number, so who qualifies for them has to follow. */
function removePhase(index: number) {
  phases.value.splice(index, 1)
  for (const { qualify = [] } of phases.value) {
    for (const rule of qualify) {
      if (rule.phase !== undefined && rule.phase > index + 1) rule.phase -= 1
    }
  }
}
</script>
