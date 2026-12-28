<template>
  <label class="field">
    {{ t('patchEditor.broadcast.model') }}
    <select :value="broadcast?.model ?? ''" @change="setModel">
      <option value="">{{ t('patchEditor.broadcast.none') }}</option>
      <option value="league">{{ t('patchEditor.broadcast.league') }}</option>
      <option value="individual">{{ t('patchEditor.broadcast.individual') }}</option>
    </select>
  </label>
  <template v-if="broadcast">
    <label v-for="field in FIELDS" :key="field" class="field">
      {{ t(`patchEditor.broadcast.${field}`, { currency }) }}
      <input
        :value="broadcast[field]"
        type="number"
        min="0"
        :max="field === 'total' ? undefined : 100"
        @change="setField(field, $event)"
      />
    </label>
    <div class="field col-span-full">
      <span>{{ t('patchEditor.broadcast.companies') }}</span>
      <ul v-if="broadcast.companyIds?.length" class="flex flex-wrap gap-1.5">
        <li
          v-for="id in broadcast.companyIds"
          :key="id"
          class="flex items-center gap-1 pl-2.5 pr-1 py-1 rounded-lg text-xs text-on-surface bg-surface-container-high"
        >
          {{ companyName(id) }}
          <button
            type="button"
            class="material-symbols-outlined text-[14px] p-0.5 rounded hover:text-error cursor-pointer"
            :aria-label="t('patchEditor.picker.remove', { club: companyName(id) })"
            @click="setCompanies(broadcast.companyIds.filter((other) => other !== id))"
          >
            close
          </button>
        </li>
      </ul>
      <div class="max-w-xs">
        <CompanySelector
          :label="t('patchEditor.broadcast.addCompany')"
          :placeholder="t('patchEditor.broadcast.addCompany')"
          :types="['tv']"
          :except="broadcast.companyIds ?? []"
          @update:model-value="setCompanies([...(broadcast.companyIds ?? []), $event])"
        />
      </div>
      <span class="hint">{{ t('patchEditor.broadcast.companiesHint') }}</span>
    </div>
  </template>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { LeagueBroadcast } from '@eleven/shared-types'
import { usePatchEditorContext } from '@/composables/usePatchEditor'
import CompanySelector from './CompanySelector.vue'

const FIELDS = ['total', 'equal', 'position', 'audience'] as const

defineProps<{ currency: string }>()
const broadcast = defineModel<LeagueBroadcast | undefined>({ required: true })

const { t } = useI18n()
const { companies } = usePatchEditorContext()

const companyName = (id: string) => companies.value.find((item) => item.id === id)?.name ?? id

function setCompanies(companyIds: string[]) {
  if (broadcast.value) broadcast.value = { ...broadcast.value, companyIds }
}

function setModel(event: Event) {
  const model = (event.target as HTMLSelectElement).value
  if (model !== 'league' && model !== 'individual') {
    broadcast.value = undefined
    return
  }
  const shares = broadcast.value ?? { total: 100_000_000, equal: 50, position: 25, audience: 25 }
  broadcast.value = { ...shares, model }
}

function setField(field: (typeof FIELDS)[number], event: Event) {
  if (!broadcast.value) return
  const amount = Math.max(0, Number((event.target as HTMLInputElement).value) || 0)
  broadcast.value = { ...broadcast.value, [field]: amount }
}
</script>

<style scoped src="./editor-fields.css"></style>
