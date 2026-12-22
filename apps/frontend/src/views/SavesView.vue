<template>
  <div class="saves-page">
    <h1 class="title">{{ t('saves.title') }}</h1>

    <div class="layout">
      <section class="list">
        <p v-if="saveStore.saves.length === 0" class="muted">{{ t('saves.empty') }}</p>
        <article v-for="save in saveStore.saves" :key="save.id" class="save-row">
          <div class="stack">
            <strong class="name">{{ save.name }}</strong>
            <span class="muted">{{ t('saves.currentDate', { date: save.currentDate }) }}</span>
          </div>
          <div class="actions">
            <BaseButton variant="primary" radius="control" @click="handleLoadSave(save.id)">
              {{ t('saves.load') }}
            </BaseButton>
            <BaseButton variant="ghost" radius="control" @click="handleDeleteSave(save.id)">
              {{ t('saves.delete') }}
            </BaseButton>
          </div>
        </article>
      </section>

      <aside class="new-card">
        <h2>{{ t('saves.new') }}</h2>
        <p class="muted">11 vs 11 • {{ t('newSave.selectClub') }}</p>
        <RouterLink to="/new-save" class="link">
          <BaseButton variant="accent" radius="pill">+ {{ t('saves.new') }}</BaseButton>
        </RouterLink>

        <hr class="w-full my-2 border-[var(--color-border)]" />

        <RouterLink to="/patch-editor" class="link">
          <BaseButton variant="secondary" radius="pill">🛠️ {{ t('patchEditor.title') }}</BaseButton>
        </RouterLink>
      </aside>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { RouterLink, useRouter } from 'vue-router'
import { useSaveStore } from '@/stores/useSaveStore'
import { onMounted } from 'vue'
import BaseButton from '@/components/base/BaseButton.vue'

const { t } = useI18n()
const router = useRouter()
const saveStore = useSaveStore()

onMounted(async () => {
  await saveStore.listSaves()
})

async function handleLoadSave(id: string) {
  await saveStore.loadSave(id)
  await router.push({ name: 'home' })
}

async function handleDeleteSave(id: string) {
  if (confirm(t('saves.deleteConfirm'))) {
    await saveStore.deleteSave(id)
  }
}
</script>

<style scoped>
.saves-page {
  max-width: 960px;
  margin: 0 auto;
  padding: var(--spacing-md);
}
.title {
  font-family: var(--font-display);
  font-size: 22px;
  font-weight: 500;
  color: var(--color-text);
  margin: 0 0 var(--spacing-sm);
}
.layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 320px;
  gap: var(--spacing-sm);
  align-items: start;
}
.list {
  display: grid;
  gap: var(--spacing-xs);
}
.save-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--spacing-sm);
  padding: 14px 16px;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  box-shadow: var(--shadow-card);
}
.stack {
  display: grid;
  gap: 2px;
}
.name {
  font-size: 13px;
  color: var(--color-text);
}
.actions {
  display: flex;
  gap: 8px;
}
.new-card {
  display: grid;
  justify-items: center;
  gap: 10px;
  padding: var(--spacing-md);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-card);
  box-shadow: var(--shadow-card);
  text-align: center;
}
.new-card h2 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 16px;
  font-weight: 500;
  color: var(--color-text);
}
.link {
  width: 100%;
}
.link :deep(button) {
  width: 100%;
}
.muted {
  color: var(--color-text-secondary);
  font-size: 12px;
}

@media (max-width: 900px) {
  .layout {
    grid-template-columns: 1fr;
  }
}
</style>
