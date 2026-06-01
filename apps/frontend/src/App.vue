<template>
  <div class="min-h-screen flex flex-col">
    <header class="flex items-center justify-between px-4 py-2 border-b dark:border-gray-700 bg-white dark:bg-gray-900">
      <div class="font-bold">Eleven Simulation</div>
      <div class="flex items-center gap-2 text-sm">
        <template v-if="auth.isAuthenticated">
          <span class="text-gray-600 dark:text-gray-300">{{ auth.user?.name }}</span>
          <button class="px-2 py-1 border rounded" @click="syncNow">{{ t('common.syncNow') || 'Sync Now' }}</button>
          <button class="px-2 py-1 border rounded" @click="auth.logout()">{{ t('auth.logout') || 'Logout' }}</button>
        </template>
        <template v-else>
          <RouterLink to="/login" class="px-2 py-1 border rounded">{{ t('auth.login') }}</RouterLink>
          <RouterLink to="/register" class="px-2 py-1 border rounded">{{ t('auth.register') }}</RouterLink>
        </template>
      </div>
    </header>

    <main class="flex-1">
      <RouterView />
    </main>
  </div>
</template>

<script setup lang="ts">
import { onMounted } from 'vue'
import { RouterLink, RouterView } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useAuthStore } from '@/stores/useAuthStore'
import { useSaveStore } from '@/stores/useSaveStore'

const { t } = useI18n()
const auth = useAuthStore()
const saveStore = useSaveStore()

onMounted(() => {
  auth.hydrate()
  saveStore.hydrate()
})

async function syncNow() {
  // Stub: integrar com serviço de sync após definição do formato do save no cliente
  // Exibir só um feedback mínimo por enquanto
  alert('Sync disparado (stub).')
}
</script>
