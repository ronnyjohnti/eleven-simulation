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
    <slot name="icon">
      <CountryFlag v-if="country" :country="country" size="normal" />
      <span v-else class="material-symbols-outlined text-[24px] text-on-surface-variant">public</span>
    </slot>
    <div class="min-w-0 flex-1 basis-52">
      <h2 class="font-headline-sm text-lg text-on-surface truncate">{{ name }}</h2>
      <p class="text-xs font-data-mono text-on-surface-variant truncate">{{ id }}</p>
    </div>
    <RowButton v-if="!once" icon="content_copy" @click="$emit('duplicate')">
      {{ t('patchEditor.catalog.duplicate') }}
    </RowButton>
    <RowButton
      icon="delete"
      tone="danger"
      :disabled="Boolean(keepReason)"
      :title="keepReason"
      @click="$emit('remove')"
    >
      {{ t('patchEditor.catalog.remove') }}
    </RowButton>
  </header>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import CountryFlag from '@/components/app/CountryFlag.vue'
import RowButton from '@/components/app/RowButton.vue'

defineProps<{
  id: string
  name: string
  country?: string | undefined
  /** For what makes no sense twice, such as a player. */
  once?: boolean
  /** Why it cannot be taken out now. */
  keepReason?: string | undefined
}>()
defineEmits<{ back: []; duplicate: []; remove: [] }>()

const { t } = useI18n()
</script>
