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
  </template>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { LeagueBroadcast } from '@eleven/shared-types'

const FIELDS = ['total', 'equal', 'position', 'audience'] as const

defineProps<{ currency: string }>()
const broadcast = defineModel<LeagueBroadcast | undefined>({ required: true })

const { t } = useI18n()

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
