<template>
  <AppModal
    wide
    :title="t('patchEditor.catalog.create')"
    :subtitle="t('patchEditor.catalog.createHint')"
    @close="$emit('close')"
  >
    <div
      role="radiogroup"
      :aria-label="t('patchEditor.catalog.dispute')"
      class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3"
    >
      <OptionCard
        v-for="option in OPTIONS"
        :key="option.template"
        :icon="option.icon"
        :title="titleOf(option.template)"
        :selected="template === option.template"
        @click="template = option.template"
      >
        {{ t(`patchEditor.catalog.templates.${option.template}`) }}
      </OptionCard>
    </div>
    <div class="fields">
      <label class="field">
        {{ t('patchEditor.catalog.name') }}
        <input v-model="name" type="text" :placeholder="t('patchEditor.fields.newCompetition')" />
      </label>
      <EditorCountry
        v-model="country"
        :empty-label="template === 'league' ? undefined : t('patchEditor.cups.anyCountry')"
      />
    </div>
    <template #footer>
      <BaseButton variant="ghost" @click="$emit('close')">{{ t('common.cancel') }}</BaseButton>
      <BaseButton :disabled="template === 'league' && !country" @click="create">
        {{ t('patchEditor.catalog.createAction') }}
      </BaseButton>
    </template>
  </AppModal>
</template>

<script lang="ts">
import type { CupTemplate } from '@/utils/cupTemplates'

export interface NewCompetition {
  name: string
  country: string
  template: CupTemplate | 'league'
}
</script>

<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import AppModal from '@/components/app/AppModal.vue'
import BaseButton from '@/components/base/BaseButton.vue'
import OptionCard from '@/components/new-career/OptionCard.vue'
import EditorCountry from './EditorCountry.vue'

const OPTIONS: { template: NewCompetition['template']; icon: string }[] = [
  { template: 'league', icon: 'format_list_numbered' },
  { template: 'knockout', icon: 'account_tree' },
  { template: 'groups', icon: 'grid_view' },
  { template: 'champions', icon: 'stars' },
  { template: 'singleTable', icon: 'table_rows' },
]

const emit = defineEmits<{ close: []; create: [competition: NewCompetition] }>()

const { t } = useI18n()
const template = ref<NewCompetition['template']>('league')
const name = ref('')
const country = ref('BRA')

const titleOf = (option: NewCompetition['template']) =>
  option === 'league'
    ? t('patchEditor.catalog.disputes.roundRobin')
    : t(`patchEditor.cups.templates.${option}`)

function create() {
  emit('create', {
    name: name.value.trim() || t('patchEditor.fields.newCompetition'),
    country: country.value,
    template: template.value,
  })
}
</script>

<style scoped src="./editor-fields.css"></style>
