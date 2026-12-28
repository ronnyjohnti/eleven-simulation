<template>
  <p v-if="number === phases.length" class="text-xs text-on-surface-variant">
    {{ t('patchEditor.cups.lastTable') }}
  </p>
  <template v-else>
    <ul v-if="qualify?.length" class="flex flex-col gap-1.5">
      <li v-for="(rule, i) in qualify" :key="i" class="rounded-lg bg-surface-container">
        <div class="flex items-center gap-2 pl-3 pr-1.5 py-1.5">
          <button
            type="button"
            class="flex-1 min-w-0 flex items-center gap-2 text-left text-sm text-on-surface cursor-pointer"
            :aria-expanded="openIndex === i"
            @click="openIndex = openIndex === i ? -1 : i"
          >
            <span class="truncate">
              {{ qualificationText(t, rule, phaseName(t, phases, rule.phase ?? number + 1)) }}
            </span>
            <span class="material-symbols-outlined text-[18px] text-on-surface-variant ml-auto">
              {{ openIndex === i ? 'expand_less' : 'edit' }}
            </span>
          </button>
          <button
            type="button"
            class="material-symbols-outlined text-[18px] p-1.5 rounded text-on-surface-variant hover:text-error cursor-pointer"
            :aria-label="t('patchEditor.cups.removeQualify')"
            @click="remove(i)"
          >
            close
          </button>
        </div>
        <div v-if="openIndex === i" class="fields px-3 pb-3 pt-1">
          <EditorNumber
            v-model="rule.places[0]"
            :label="t('patchEditor.cups.fromPlace')"
            :min="1"
            required
          />
          <EditorNumber
            v-model="rule.places[1]"
            :label="t('patchEditor.cups.toPlace')"
            :min="1"
            required
          />
          <label class="field">
            {{ t('patchEditor.cups.goesTo') }}
            <select
              :value="rule.phase ?? number + 1"
              @change="rule.phase = Number(($event.target as HTMLSelectElement).value)"
            >
              <option v-for="step in phases.length - number" :key="step" :value="number + step">
                {{ number + step }}. {{ phaseName(t, phases, number + step) }}
              </option>
            </select>
          </label>
          <EditorNumber
            :label="t('patchEditor.cups.best')"
            :model-value="rule.best"
            :min="1"
            :placeholder="t('patchEditor.cups.everyone')"
            @update:model-value="assignOptional(rule, 'best', $event)"
          />
        </div>
      </li>
    </ul>
    <div>
      <RowButton icon="add" @click="add">{{ t('patchEditor.cups.addQualify') }}</RowButton>
    </div>
  </template>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { CupPhase, CupQualification } from '@eleven/shared-types'
import RowButton from '@/components/app/RowButton.vue'
import { phaseName, qualificationText } from '@/utils/cupText'
import { assignOptional } from '@/utils/optional'
import EditorNumber from './EditorNumber.vue'

defineProps<{ number: number; phases: CupPhase[] }>()

const qualify = defineModel<CupQualification[] | undefined>('qualify', { required: true })

const { t } = useI18n()
const openIndex = ref(-1)

function add() {
  const next = (qualify.value?.at(-1)?.places[1] ?? 0) + 1
  qualify.value = [...(qualify.value ?? []), { places: [next, next] }]
  openIndex.value = qualify.value.length - 1
}

function remove(index: number) {
  qualify.value?.splice(index, 1)
  openIndex.value = -1
}
</script>

<style scoped src="./editor-fields.css"></style>
