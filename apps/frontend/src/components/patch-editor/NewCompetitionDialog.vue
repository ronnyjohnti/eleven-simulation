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
      <label v-if="template !== 'league'" class="field">
        {{ t('patchEditor.region.size') }}
        <select v-model.number="size">
          <option v-for="count in sizes" :key="count" :value="count">{{ count }}</option>
        </select>
      </label>
    </div>
    <EditorBlock
      v-if="isRegional"
      :title="t('patchEditor.region.title')"
      :hint="t('patchEditor.region.hint')"
    >
      <StatesPicker v-model="states" />
      <p
        role="status"
        class="text-xs"
        :class="available < size ? 'text-error' : 'text-on-surface-variant'"
      >
        {{ t('patchEditor.region.available', { count: available }) }}
      </p>
    </EditorBlock>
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
  /** Only clubs of these states; without them, the ones of the whole country. */
  states: string[]
  /** How many clubs play it, in a cup. */
  clubs: number
}
</script>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import AppModal from '@/components/app/AppModal.vue'
import BaseButton from '@/components/base/BaseButton.vue'
import OptionCard from '@/components/new-career/OptionCard.vue'
import { usePatchEditorContext } from '@/composables/usePatchEditor'
import { countryIso2 } from '@/utils/countries'
import { TEMPLATE_SIZES, templateSize } from '@/utils/cupTemplates'
import EditorBlock from './EditorBlock.vue'
import EditorCountry from './EditorCountry.vue'
import StatesPicker from './StatesPicker.vue'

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
const states = ref<string[]>([])
const size = ref(0)
const { clubOptions } = usePatchEditorContext()

const isRegional = computed(
  () => template.value !== 'league' && countryIso2(country.value) === 'br',
)
const available = computed(
  () =>
    clubOptions.value.filter(
      (club) =>
        (!country.value || club.countryCode === country.value) &&
        (!isRegional.value ||
          states.value.length === 0 ||
          states.value.includes(club.state ?? '')),
    ).length,
)
const sizes = computed(() =>
  template.value === 'league' ? [] : [...TEMPLATE_SIZES[template.value]].sort((a, b) => a - b),
)
watch(
  [template, available],
  () => {
    if (template.value !== 'league') size.value = templateSize(template.value, available.value)
  },
  { immediate: true },
)

const titleOf = (option: NewCompetition['template']) =>
  option === 'league'
    ? t('patchEditor.catalog.disputes.roundRobin')
    : t(`patchEditor.cups.templates.${option}`)

function create() {
  emit('create', {
    name: name.value.trim() || t('patchEditor.fields.newCompetition'),
    country: country.value,
    template: template.value,
    states: isRegional.value ? states.value : [],
    clubs: size.value,
  })
}
</script>

<style scoped src="./editor-fields.css"></style>
