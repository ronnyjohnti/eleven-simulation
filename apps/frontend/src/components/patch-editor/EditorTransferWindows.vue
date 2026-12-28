<template>
  <EditorBlock :title="t('patchEditor.windows.title')" :hint="t('patchEditor.windows.hint')">
    <ul class="flex flex-col gap-3">
      <li
        v-for="(window, index) in shown"
        :key="`${index}_${window.start}_${window.end}`"
        class="flex flex-wrap items-end gap-3"
      >
        <label v-for="key in DAYS" :key="key" class="field">
          {{ t(`patchEditor.windows.${key}`) }}
          <input
            :value="toDayMonth(window[key])"
            type="text"
            inputmode="numeric"
            maxlength="5"
            :placeholder="t('patchEditor.season.format')"
            @change="setDay(index, key, $event)"
          />
        </label>
        <BaseButton variant="ghost" :disabled="shown.length === 1" @click="remove(index)">
          {{ t('patchEditor.windows.remove') }}
        </BaseButton>
      </li>
    </ul>
    <div class="flex flex-wrap gap-2">
      <BaseButton variant="ghost" :disabled="shown.length >= MAX_WINDOWS" @click="add">
        {{ t('patchEditor.windows.add') }}
      </BaseButton>
      <BaseButton v-if="windows" variant="ghost" @click="windows = undefined">
        {{ t('patchEditor.windows.useDefault') }}
      </BaseButton>
    </div>
  </EditorBlock>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { CompetitionSeason, TransferWindow } from '@eleven/shared-types'
import { defaultTransferWindows } from '@eleven/simulation-engine'
import BaseButton from '@/components/base/BaseButton.vue'
import { toDayMonth, toMonthDay } from '@/utils/monthDay'
import EditorBlock from './EditorBlock.vue'

const DAYS = ['start', 'end'] as const
const MAX_WINDOWS = 4

const props = defineProps<{ season: CompetitionSeason | undefined }>()
/** Without a value, the league follows the usual windows of its calendar. */
const windows = defineModel<TransferWindow[] | undefined>({ required: true })

const { t } = useI18n()
const shown = computed(() => windows.value ?? defaultTransferWindows(props.season))

function setDay(index: number, key: keyof TransferWindow, event: Event) {
  const input = event.target as HTMLInputElement
  const day = toMonthDay(input.value)
  if (day) {
    windows.value = shown.value.map((item, i) => (i === index ? { ...item, [key]: day } : item))
  } else {
    // Not a day of the year: the field goes back to the one it had
    input.value = toDayMonth(shown.value[index]?.[key])
  }
}

const add = () => (windows.value = [...shown.value, { start: '01-01', end: '01-31' }])
const remove = (index: number) => (windows.value = shown.value.filter((_, i) => i !== index))
</script>

<style scoped src="./editor-fields.css"></style>
