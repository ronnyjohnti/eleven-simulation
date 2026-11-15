<template>
  <div class="app-shell">
    <header v-if="!route.path.startsWith('/game')" class="app-header">
      <div class="brand">Eleven Simulation</div>
      <div class="actions">
        <button class="theme-toggle" :aria-label="t('common.toggleTheme') || 'Toggle theme'" @click="theme.toggleTheme()">
          <span v-if="theme.activeTheme === 'dark'">☀️</span>
          <span v-else>🌙</span>
        </button>
        <template v-if="auth.isAuthenticated">
          <span class="user-name">{{ auth.user?.name }}</span>
          <BaseButton variant="ghost" radius="control" @click="syncNow">{{ t('common.syncNow') || 'Sync Now' }}</BaseButton>
          <BaseButton variant="ghost" radius="control" @click="auth.logout()">{{ t('auth.logout') || 'Logout' }}</BaseButton>
        </template>
        <template v-else>
          <RouterLink to="/login" class="link"><BaseButton variant="ghost" radius="pill"> {{ t('auth.login') }} </BaseButton></RouterLink>
          <RouterLink to="/register" class="link"><BaseButton variant="ghost" radius="pill"> {{ t('auth.register') }} </BaseButton></RouterLink>
        </template>
      </div>
    </header>

    <main class="app-main">
      <RouterView />
    </main>
  </div>
</template>

<script setup lang="ts">
import { onMounted } from 'vue'
import { RouterLink, RouterView, useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useAuthStore } from '@/stores/useAuthStore'
import { useSaveStore } from '@/stores/useSaveStore'
import { useThemeStore } from '@/stores/useThemeStore'
import BaseButton from '@/components/base/BaseButton.vue'

const { t } = useI18n()
const route = useRoute()
const auth = useAuthStore()
const saveStore = useSaveStore()
const theme = useThemeStore()

onMounted(() => {
  auth.hydrate()
  saveStore.hydrate()
})

async function syncNow() {
  alert('Sync disparado (stub).')
}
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
.user-name {
  color: var(--color-text-secondary);
  font-family: var(--font-body);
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
.link {
  text-decoration: none;
}
.app-main {
  flex: 1;
  background: var(--color-bg);
}
</style>
