<template>
  <AppModal :title="t('start.update.title', { name: save.name })" @close="$emit('cancel')">
    <div class="flex flex-col gap-3 text-sm text-on-surface">
      <p>{{ t('start.update.message') }}</p>
      <p class="text-on-surface-variant">{{ t('start.update.lost') }}</p>
      <p
        v-if="message"
        :class="message.type === 'success' ? 'text-primary' : 'text-error'"
        role="status"
      >
        {{ message.text }}
      </p>
    </div>
    <template #footer>
      <BaseButton variant="ghost" :disabled="isBusy || busy" @click="exportSave(save.id)">
        {{ isBusy ? t('saves.file.working') : t('start.update.export') }}
      </BaseButton>
      <BaseButton :disabled="isBusy || busy" @click="$emit('confirm')">
        {{ busy ? t('common.loading') : t('start.update.confirm') }}
      </BaseButton>
    </template>
  </AppModal>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { Save } from '@eleven/shared-types'
import AppModal from '@/components/app/AppModal.vue'
import BaseButton from '@/components/base/BaseButton.vue'
import { useSaveFile } from '@/composables/useSaveFile'

defineProps<{ save: Save; busy: boolean }>()
defineEmits<{ confirm: []; cancel: [] }>()

const { t } = useI18n()
const { isBusy, message, exportSave } = useSaveFile()
</script>
