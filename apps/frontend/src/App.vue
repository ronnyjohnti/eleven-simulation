<template>
  <div class="app-shell">
    <header v-if="!route.path.startsWith('/game')" class="app-header">
      <div class="brand">Eleven Simulation</div>
      <div class="actions">
        <button class="theme-toggle" :aria-label="t('common.toggleTheme')" @click="theme.toggleTheme()">
          <span v-if="theme.activeTheme === 'dark'">☀️</span>
          <span v-else>🌙</span>
        </button>
      </div>
    </header>

    <main class="app-main">
      <!-- Opening a career updates its data, so no screen may read or change it before that -->
      <RouterView v-if="isReady" />
      <p v-else class="loading">{{ t('common.loading') }}</p>
    </main>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { RouterView, useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useSaveStore } from '@/stores/useSaveStore'
import { useThemeStore } from '@/stores/useThemeStore'

const { t } = useI18n()
const route = useRoute()
const saveStore = useSaveStore()
const theme = useThemeStore()

const isReady = ref(false)

onMounted(async () => {
  try {
    await saveStore.hydrate()
  } finally {
    isReady.value = true
  }
})
</script>

<style scoped>
.app-shell {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  background: var(--color-bg);
  color: var(--color-text);
}
.app-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  background: var(--color-surface);
  border-bottom: 1px solid var(--color-border);
}
.brand {
  font-family: var(--font-display);
  font-weight: 500;
  font-size: 18px;
  color: var(--color-text);
}
.actions {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
}
.theme-toggle {
  width: 36px;
  height: 36px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-text);
  cursor: pointer;
  display: grid;
  place-items: center;
}
.loading {
  padding: 24px;
  text-align: center;
  color: var(--color-text-secondary);
}
.app-main {
  flex: 1;
  background: var(--color-bg);
}
</style>
