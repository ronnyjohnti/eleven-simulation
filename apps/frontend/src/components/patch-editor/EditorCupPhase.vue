<template>
  <li
    class="rounded-xl bg-surface-container-low border"
    :class="hasProblem ? 'border-error/60' : isOpen ? 'border-primary/50' : 'border-outline-variant/15'"
  >
    <button
      type="button"
      class="w-full flex items-start gap-3 px-4 py-3 text-left cursor-pointer"
      :aria-expanded="isOpen"
      @click="$emit('toggle')"
    >
      <span
        class="w-7 h-7 shrink-0 grid place-items-center rounded-full text-xs font-bold"
        :class="hasProblem ? 'bg-error/15 text-error' : 'bg-primary/15 text-primary'"
      >
        {{ number }}
      </span>
      <span class="flex-1 min-w-0">
        <span class="block text-sm font-semibold text-on-surface">
          {{ phaseName(t, cup.phases, number) }}
        </span>
        <span class="block text-xs text-on-surface-variant">
          {{ t(`patchEditor.cups.kinds.${kind}`) }}: {{ phaseWay(t, phase) }}
        </span>
        <span v-if="!isOpen && newcomers" class="block text-xs text-on-surface-variant mt-0.5">
          {{ t('patchEditor.cups.entries') }}: {{ newcomers }}
        </span>
      </span>
      <span class="flex flex-col items-end text-xs text-on-surface-variant whitespace-nowrap">
        <strong class="text-on-surface">{{ t('competitions.clubCount', { count: size }) }}</strong>
        {{ days }}
      </span>
      <span class="material-symbols-outlined text-[20px] text-on-surface-variant">
        {{ isOpen ? 'expand_less' : 'expand_more' }}
      </span>
    </button>

    <div v-if="isOpen" class="px-4 pb-4 flex flex-col gap-5 divide-y divide-outline-variant/15">
      <EditorBlock class="pt-4" :title="t('patchEditor.detail.format')">
        <EditorPhaseFormat v-model:phase="phase" :cup="cup" :number="number" :size="size" />
      </EditorBlock>
      <EditorBlock class="pt-4" :title="t('patchEditor.cups.entries')" :hint="entriesHint">
        <EditorCupEntries v-model:entries="phase.entries" />
      </EditorBlock>
      <EditorBlock
        v-if="kind !== 'knockout'"
        class="pt-4"
        :title="t('patchEditor.cups.qualify')"
      >
        <EditorCupQualify
          v-model:qualify="phase.qualify"
          :number="number"
          :phases="cup.phases"
        />
      </EditorBlock>
      <div class="pt-4 flex justify-end">
        <RowButton icon="delete" tone="danger" @click="$emit('remove')">
          {{ t('patchEditor.cups.removePhase', { n: number }) }}
        </RowButton>
      </div>
    </div>
  </li>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { CupDefinition, CupPhase } from '@eleven/shared-types'
import { phaseKind } from '@eleven/simulation-engine'
import RowButton from '@/components/app/RowButton.vue'
import { useEntryText } from '@/composables/useEntryText'
import { usePatchEditorContext } from '@/composables/usePatchEditor'
import { cupWeekDay, phaseName, phaseWay } from '@/utils/cupText'
import EditorBlock from './EditorBlock.vue'
import EditorCupEntries from './EditorCupEntries.vue'
import EditorCupQualify from './EditorCupQualify.vue'
import EditorPhaseFormat from './EditorPhaseFormat.vue'

const SUMMARIZED_ENTRIES = 3

const props = defineProps<{
  cup: CupDefinition
  number: number
  /** Clubs that play the phase. */
  size: number
  isOpen: boolean
  hasProblem: boolean
}>()
defineEmits<{ toggle: []; remove: [] }>()

const phase = defineModel<CupPhase>('phase', { required: true })

const { t } = useI18n()
const { startDate } = usePatchEditorContext()
const entryText = useEntryText()

const kind = computed(() => phaseKind(phase.value))
const entriesHint = computed(() =>
  props.number > 1 ? t('patchEditor.cups.entriesHint') : undefined,
)

const newcomers = computed(() => {
  const entries = phase.value.entries ?? []
  const texts = entries.slice(0, SUMMARIZED_ENTRIES).map(entryText)
  const others = entries.length - texts.length
  if (others > 0) texts.push(t('patchEditor.cups.moreEntries', { count: others }, others))
  return texts.join(' • ')
})

const days = computed(() => {
  const { weeks } = phase.value
  const day = (week: number | undefined) => cupWeekDay(props.cup, startDate.value, week ?? NaN)
  const ends = [...new Set([day(weeks[0]), day(weeks.at(-1))])].filter(Boolean)
  return ends.join(' – ')
})
</script>
