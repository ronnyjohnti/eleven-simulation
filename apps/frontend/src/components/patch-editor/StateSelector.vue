<template>
  <SearchSelector
    :model-value="state"
    :label="t('patchEditor.clubs.state')"
    :options="OPTIONS"
    :placeholder="t('patchEditor.clubs.noState')"
    :clear-label="t('patchEditor.clubs.noState')"
    @update:model-value="state = $event || undefined"
  />
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import SearchSelector from '@/components/app/SearchSelector.vue'
import { BRAZIL_STATES } from '@/utils/brazilStates'

const OPTIONS = Object.entries(BRAZIL_STATES).map(([id, name]) => ({ id, name }))

const state = defineModel<string | undefined>({ required: true })

const { t } = useI18n()
</script>
