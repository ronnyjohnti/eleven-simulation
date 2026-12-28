<template>
  <p v-if="list.total.value === 0" class="py-10 text-center text-sm text-on-surface-variant">
    {{ t('patchEditor.catalog.nothing') }}
  </p>
  <div v-else-if="list.hidden.value > 0" class="flex justify-center">
    <RowButton icon="expand_more" @click="list.more">
      {{ t('patchEditor.catalog.showMore', { count: list.hidden.value }) }}
    </RowButton>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import RowButton from '@/components/app/RowButton.vue'
import type { PartialList } from '@/composables/usePartialList'

defineProps<{ list: PartialList }>()

const { t } = useI18n()
</script>
