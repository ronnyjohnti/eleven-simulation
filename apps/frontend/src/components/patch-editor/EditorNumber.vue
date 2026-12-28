<template>
  <label class="field">
    {{ label }}
    <input
      ref="input"
      :value="modelValue ?? ''"
      type="number"
      :min="min"
      :max="max"
      :step="step"
      :placeholder="placeholder"
      @change="change"
    />
    <span v-if="hint" class="hint">{{ hint }}</span>
  </label>
</template>

<script setup lang="ts">
import { ref } from 'vue'

const props = withDefaults(
  defineProps<{
    label: string
    modelValue: number | null | undefined
    min?: number
    max?: number | undefined
    step?: number
    placeholder?: string
    hint?: string | undefined
    /** Without a value the field goes back to the one it had. */
    required?: boolean
  }>(),
  { min: 0, max: undefined, step: 1, placeholder: '', hint: undefined, required: false },
)
const emit = defineEmits<{ 'update:modelValue': [value: number | undefined] }>()

const input = ref<HTMLInputElement>()

function change() {
  const text = input.value?.value ?? ''
  const value = Math.round(Number(text))
  const isValid =
    text === ''
      ? !props.required
      : value >= props.min && (props.max === undefined || value <= props.max)
  if (isValid) emit('update:modelValue', text === '' ? undefined : value)
  else if (input.value) input.value.value = String(props.modelValue ?? '')
}
</script>

<style scoped src="./editor-fields.css"></style>
