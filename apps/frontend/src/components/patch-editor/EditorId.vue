<template>
  <label class="field">
    {{ t('patchEditor.meta.recordId') }}
    <input ref="input" :value="id" type="text" class="font-data-mono" @change="change" />
    <span class="hint" :class="{ 'text-error': isTaken }">
      {{ t(`patchEditor.meta.${isTaken ? 'idTaken' : 'recordIdHint'}`) }}
    </span>
  </label>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { usePatchEditorContext } from '@/composables/usePatchEditor'
import type { GraphicType } from '@/services/patch-graphics'

const props = defineProps<{ type: GraphicType; id: string }>()
const emit = defineEmits<{ renamed: [id: string] }>()

const { t } = useI18n()
const { rename } = usePatchEditorContext()
const input = ref<HTMLInputElement>()
const isTaken = ref(false)

function change() {
  const id = input.value?.value.trim() ?? ''
  if (id === props.id) return
  isTaken.value = !rename(props.type, props.id, id)
  if (!isTaken.value) emit('renamed', id)
  else if (input.value) input.value.value = props.id
}
</script>

<style scoped src="./editor-fields.css"></style>
