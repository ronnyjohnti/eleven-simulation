<template>
  <label class="field">
    {{ t('patchEditor.titles.type') }}
    <select :value="type ?? ''" @change="setType">
      <option v-if="automatic" value="">
        {{ t('patchEditor.titles.automatic', { type: t(`titles.${automatic}`) }) }}
      </option>
      <option v-for="option in TITLE_TYPES" :key="option" :value="option">
        {{ t(`titles.${option}`) }}
      </option>
    </select>
  </label>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { TITLE_TYPES, type TitleType } from '@eleven/shared-types'

/** The type that the game gives by itself; without it, one must be chosen. */
defineProps<{ automatic?: TitleType | undefined }>()
const type = defineModel<TitleType | undefined>({ required: true })

const { t } = useI18n()

function setType(event: Event) {
  type.value = ((event.target as HTMLSelectElement).value || undefined) as TitleType | undefined
}
</script>

<style scoped src="./editor-fields.css"></style>
