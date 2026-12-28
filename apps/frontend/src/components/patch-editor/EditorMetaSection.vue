<template>
  <div class="fields">
    <label class="field">
      {{ t('patchEditor.meta.name') }}
      <input
        v-model="database.name"
        type="text"
        :placeholder="t('patchEditor.fields.nameExample')"
      />
    </label>
    <label class="field">
      {{ t('patchEditor.meta.id') }}
      <input v-model="database.id" type="text" :placeholder="t('patchEditor.fields.idExample')" />
      <span class="hint">{{ t('patchEditor.meta.idHint') }}</span>
    </label>
    <label class="field">
      {{ t('patchEditor.meta.startDate') }}
      <input :value="database.startDate.slice(0, 10)" type="date" @change="setStartDate" />
    </label>
    <label class="field col-span-full">
      {{ t('patchEditor.meta.description') }}
      <textarea
        v-model="database.description"
        rows="3"
        :placeholder="t('patchEditor.fields.descriptionExample')"
      ></textarea>
    </label>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { DatabaseDefinition } from '@eleven/database-schema'

const database = defineModel<DatabaseDefinition>('database', { required: true })

const { t } = useI18n()

function setStartDate(event: Event) {
  const input = event.target as HTMLInputElement
  if (input.value) database.value.startDate = `${input.value}T00:00:00.000Z`
  else input.value = database.value.startDate.slice(0, 10)
}
</script>

<style scoped src="./editor-fields.css"></style>
