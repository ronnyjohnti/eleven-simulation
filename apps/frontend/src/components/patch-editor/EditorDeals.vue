<template>
  <EditorBlock :title="t('patchEditor.deals.title')" :hint="t('patchEditor.deals.hint')">
    <div
      v-for="(deal, index) in deals"
      :key="index"
      class="flex flex-wrap items-end gap-3 p-3 rounded-xl bg-surface-container-low"
    >
      <label class="field w-44">
        {{ t('patchEditor.deals.role') }}
        <select v-model="deal.role">
          <option v-for="role in roles" :key="role" :value="role">
            {{ t(`competitions.info.dealOf.${role}`) }}
          </option>
        </select>
      </label>
      <div class="field flex-1 min-w-48">
        {{ t('patchEditor.companies.company') }}
        <CompanySelector
          v-model="deal.companyId"
          :label="t('patchEditor.companies.company')"
          :types="deal.role === 'tv' ? ['tv'] : ['brand', 'supplier']"
        />
      </div>
      <EditorNumber
        v-model="deal.value"
        class="w-44"
        :label="t('patchEditor.deals.value', { currency })"
        :step="50000"
        required
      />
      <RowButton
        icon="close"
        tone="danger"
        :aria-label="t('patchEditor.deals.remove')"
        @click="deals = deals?.filter((_, other) => other !== index)"
      />
    </div>
    <div>
      <RowButton icon="add" @click="add">{{ t('patchEditor.deals.add') }}</RowButton>
    </div>
  </EditorBlock>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { CompetitionDeal } from '@eleven/shared-types'
import RowButton from '@/components/app/RowButton.vue'
import CompanySelector from './CompanySelector.vue'
import EditorBlock from './EditorBlock.vue'
import EditorNumber from './EditorNumber.vue'

const props = defineProps<{ currency: string; roles: readonly CompetitionDeal['role'][] }>()
const deals = defineModel<CompetitionDeal[] | undefined>({ required: true })

const { t } = useI18n()

function add() {
  const role = props.roles.find((item) => !deals.value?.some((deal) => deal.role === item))
  deals.value = [
    ...(deals.value ?? []),
    { role: role ?? 'partner', companyId: '', value: 1_000_000 },
  ]
}
</script>

<style scoped src="./editor-fields.css"></style>
