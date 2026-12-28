<template>
  <div class="field">
    {{ t('patchEditor.catalog.country') }}
    <CountrySelector v-model="country" v-bind="emptyLabel ? { emptyLabel } : {}" />
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import CountrySelector from '@/components/app/CountrySelector.vue'

defineProps<{ emptyLabel?: string | undefined }>()
const country = defineModel<string | undefined>({ required: true })

const { t } = useI18n()
</script>

<style scoped src="./editor-fields.css"></style>
