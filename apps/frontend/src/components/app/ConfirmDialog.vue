<template>
  <AppModal :title="title" @close="$emit('cancel')">
    <p class="text-sm text-on-surface">{{ message }}</p>
    <template #footer>
      <BaseButton variant="ghost" @click="$emit('cancel')">{{ t('common.cancel') }}</BaseButton>
      <BaseButton :disabled="busy" @click="$emit('confirm')">{{ confirmLabel }}</BaseButton>
    </template>
  </AppModal>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import BaseButton from '@/components/base/BaseButton.vue'
import AppModal from './AppModal.vue'

defineProps<{ title: string; message: string; confirmLabel: string; busy?: boolean }>()
defineEmits<{ confirm: []; cancel: [] }>()

const { t } = useI18n()
</script>
