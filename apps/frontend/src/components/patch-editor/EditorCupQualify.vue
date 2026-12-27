<template>
  <div class="flex flex-col gap-2">
    <strong class="text-xs text-on-surface">{{ t('patchEditor.cups.qualify') }}</strong>
    <p v-if="number === phaseCount" class="text-xs text-on-surface-variant">
      {{ t('patchEditor.cups.lastTable') }}
    </p>
    <template v-else>
      <div v-for="(rule, i) in qualify" :key="i" class="flex flex-wrap items-end gap-3">
        <label class="field w-28">
          {{ t('patchEditor.cups.fromPlace') }}
          <input v-model.number="rule.places[0]" type="number" min="1" />
        </label>
        <label class="field w-28">
          {{ t('patchEditor.cups.toPlace') }}
          <input v-model.number="rule.places[1]" type="number" min="1" />
        </label>
        <label class="field w-44">
          {{ t('patchEditor.cups.goesTo') }}
          <select
            :value="rule.phase ?? number + 1"
            @change="rule.phase = Number(($event.target as HTMLSelectElement).value)"
          >
            <option v-for="target in phaseCount - number" :key="target" :value="number + target">
              {{ t('competitions.stages.round', { n: number + target }) }}
            </option>
          </select>
        </label>
        <label class="field w-52">
          {{ t('patchEditor.cups.best') }}
          <input
            :value="rule.best ?? ''"
            type="number"
            min="1"
            :placeholder="t('patchEditor.cups.everyone')"
            @change="setBest(rule, Number(($event.target as HTMLInputElement).value))"
          />
        </label>
        <BaseButton
          variant="ghost"
          radius="control"
          :aria-label="t('patchEditor.cups.removeQualify')"
          @click="qualify?.splice(i, 1)"
        >
          ✕
        </BaseButton>
      </div>
      <button
        type="button"
        class="self-start text-xs font-semibold text-primary hover:underline"
        @click="addRule"
      >
        + {{ t('patchEditor.cups.addQualify') }}
      </button>
    </template>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { CupQualification } from '@eleven/shared-types'
import BaseButton from '@/components/base/BaseButton.vue'

defineProps<{ number: number; phaseCount: number }>()

const qualify = defineModel<CupQualification[] | undefined>('qualify', { required: true })

const { t } = useI18n()

function addRule() {
  const next = (qualify.value?.at(-1)?.places[1] ?? 0) + 1
  qualify.value = [...(qualify.value ?? []), { places: [next, next] }]
}

function setBest(rule: CupQualification, best: number) {
  if (best > 0) rule.best = best
  else delete rule.best
}
</script>

<style scoped src="./cup-fields.css"></style>
