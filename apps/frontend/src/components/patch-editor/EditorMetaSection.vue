<template>
  <div class="space-y-6">
    <!-- Metadados da Base -->
    <div class="panel">
      <div class="panel-header">
        <h2 class="font-bold">{{ t('patchEditor.meta.name') }} & {{ t('patchEditor.tabs.general') }}</h2>
      </div>
      <div class="panel-body grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label class="label">{{ t('patchEditor.meta.id') }}</label>
          <input
            v-model="database.id"
            type="text"
            class="input-field"
            :placeholder="t('patchEditor.fields.idExample')"
          />
        </div>
        <div>
          <label class="label">{{ t('patchEditor.meta.name') }}</label>
          <input
            v-model="database.name"
            type="text"
            class="input-field"
            :placeholder="t('patchEditor.fields.nameExample')"
          />
        </div>
        <div class="md:col-span-2">
          <label class="label">{{ t('patchEditor.meta.description') }}</label>
          <textarea
            v-model="database.description"
            rows="2"
            class="input-field"
            :placeholder="t('patchEditor.fields.descriptionExample')"
          ></textarea>
        </div>
        <div>
          <label class="label">{{ t('patchEditor.meta.startDate') }}</label>
          <input
            v-model="database.startDate"
            type="text"
            class="input-field"
            placeholder="2026-01-04T00:00:00.000Z"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { DatabaseDefinition } from '@eleven/database-schema'

const database = defineModel<DatabaseDefinition>('database', { required: true })

const { t } = useI18n()
</script>

<style scoped>
.panel {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  overflow: hidden;
}
.panel-header {
  padding: 14px 18px;
  border-bottom: 1px solid var(--color-border);
  background: var(--color-surface-muted);
}
.panel-body {
  padding: 18px;
}
.label {
  display: block;
  font-size: 13px;
  font-weight: 600;
  margin-bottom: 6px;
  color: var(--color-text);
}
.input-field {
  width: 100%;
  padding: 8px 12px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-control);
  background: var(--color-surface);
  color: var(--color-text);
  font-size: 14px;
}
</style>
