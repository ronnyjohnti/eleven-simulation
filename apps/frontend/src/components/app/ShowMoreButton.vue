<template>
  <BaseButton v-if="list.hidden.value > 0" variant="ghost" class="self-center" @click="list.more">
    {{ t('scout.showMore', { count: list.hidden.value }) }}
  </BaseButton>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import BaseButton from '@/components/base/BaseButton.vue'
import type { PartialList } from '@/composables/usePartialList'

/** Shows the next rows of a long table, under it. */
defineProps<{ list: PartialList }>()

const { t } = useI18n()
</script>
