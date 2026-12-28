<template>
  <AppModal
    :title="t('patchEditor.open.title')"
    :subtitle="t('patchEditor.open.hint')"
    @close="$emit('close')"
  >
    <FileDrop
      :label="t('patchEditor.open.file')"
      accept=".elevenpatch,.zip,.json"
      @select="$emit('file', $event)"
    />
    <ul class="flex flex-col gap-2">
      <li v-for="base in bases" :key="base.id">
        <button
          type="button"
          class="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left bg-surface-container border border-outline-variant/15 hover:border-primary/60 cursor-pointer"
          @click="$emit('base', base.id)"
        >
          <span class="material-symbols-outlined text-primary">{{ base.icon }}</span>
          <span class="min-w-0">
            <span class="block text-sm font-semibold text-on-surface truncate">{{ base.name }}</span>
            <span class="block text-xs text-on-surface-variant">{{ base.origin }}</span>
          </span>
        </button>
      </li>
    </ul>
  </AppModal>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import AppModal from '@/components/app/AppModal.vue'
import FileDrop from '@/components/app/FileDrop.vue'
import { listCustomDatabaseDefinitions } from '@/services/custom-databases'

defineEmits<{
  close: []
  file: [file: File]
  /** The id of an installed base, or empty for the one that comes with the game. */
  base: [id: string]
}>()

const { t } = useI18n()

const bases = computed(() => [
  {
    id: '',
    name: t('patchEditor.open.realWorld'),
    origin: t('patchEditor.open.bundled'),
    icon: 'public',
  },
  ...listCustomDatabaseDefinitions().map(({ id, name }) => ({
    id,
    name,
    origin: t('patchEditor.open.installed'),
    icon: 'database',
  })),
])
</script>
