<template>
  <footer class="status-bar">
    <div class="left">
      <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242" />
        <path d="M12 12v9" />
        <path d="m16 16-4-4-4 4" />
      </svg>
      <span>{{ t('common.autoSaved') || 'Salvo automaticamente' }}</span>
    </div>
    <div class="right">
      <span>v0.1.0 • offline-first</span>
      <span class="online-dot" :title="online ? 'Online' : 'Offline'" />
    </div>
  </footer>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
const online = ref(navigator.onLine)
function setOnline() {
  online.value = true
}
function setOffline() {
  online.value = false
}
onMounted(() => {
  window.addEventListener('online', setOnline)
  window.addEventListener('offline', setOffline)
})
onUnmounted(() => {
  window.removeEventListener('online', setOnline)
  window.removeEventListener('offline', setOffline)
})
</script>

<style scoped>
.status-bar {
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 12px;
  background: var(--color-surface);
  border-top: 1px solid var(--color-border);
  flex-shrink: 0;
  font-family: var(--font-mono);
  font-size: 10px;
  color: var(--color-text-secondary);
  user-select: none;
}
.left,
.right {
  display: flex;
  align-items: center;
  gap: 10px;
}
.left svg {
  opacity: 0.8;
}
.online-dot {
  width: 8px;
  height: 8px;
  border-radius: 9999px;
  background: var(--color-primary);
}
.online-dot[title='Offline'] {
  background: #f44336;
}
</style>
