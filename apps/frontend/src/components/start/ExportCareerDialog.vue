<template>
  <AppModal :title="t('saves.exportDialog.title')" @close="$emit('close')">
    <form id="export-career" class="flex flex-col gap-2" @submit.prevent="submit">
      <label for="export-career-name" class="text-sm font-semibold text-on-surface">
        {{ t('newSave.careerName') }}
      </label>
      <input
        id="export-career-name"
        v-model="name"
        type="text"
        required
        maxlength="60"
        class="w-full px-3 py-2.5 rounded-lg bg-surface-container border border-outline-variant/40 text-sm text-on-surface focus:border-primary focus:outline-none"
      />
      <p class="text-xs text-on-surface-variant">{{ t('saves.exportDialog.hint') }}</p>
    </form>
    <template #footer>
      <BaseButton variant="ghost" @click="$emit('close')">{{ t('common.cancel') }}</BaseButton>
      <BaseButton type="submit" form="export-career" :disabled="busy || !name.trim()">
        {{ t(busy ? 'saves.file.working' : 'saves.exportDialog.confirm') }}
      </BaseButton>
    </template>
  </AppModal>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Save } from '@eleven/shared-types'
import AppModal from '@/components/app/AppModal.vue'
import BaseButton from '@/components/base/BaseButton.vue'

/** The name that the career and its file get, chosen before the copy is saved. */
const props = defineProps<{ save: Save; busy: boolean }>()
const emit = defineEmits<{ close: []; confirm: [name: string] }>()

const { t } = useI18n()
const name = ref(props.save.name)

function submit() {
  if (!props.busy && name.value.trim()) emit('confirm', name.value.trim())
}
</script>
