<template>
  <header class="flex flex-wrap items-center gap-3">
    <button
      type="button"
      class="material-symbols-outlined p-2 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high cursor-pointer"
      :aria-label="t('patchEditor.catalog.back')"
      @click="$emit('back')"
    >
      arrow_back
    </button>
    <CountryFlag v-if="country" :country="country" size="normal" />
    <span v-else class="material-symbols-outlined text-[24px] text-on-surface-variant">public</span>
    <div class="min-w-0 flex-1 basis-52">
      <h2 class="font-headline-sm text-lg text-on-surface truncate">{{ name }}</h2>
      <p class="text-xs font-data-mono text-on-surface-variant truncate">{{ id }}</p>
    </div>
    <RowButton icon="content_copy" @click="$emit('duplicate')">
      {{ t('patchEditor.catalog.duplicate') }}
    </RowButton>
    <RowButton icon="delete" tone="danger" @click="$emit('remove')">
      {{ t('patchEditor.catalog.remove') }}
    </RowButton>
  </header>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import CountryFlag from '@/components/app/CountryFlag.vue'
import RowButton from '@/components/app/RowButton.vue'

defineProps<{ id: string; name: string; country: string }>()
defineEmits<{ back: []; duplicate: []; remove: [] }>()

const { t } = useI18n()
</script>
